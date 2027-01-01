// People who go about the jobs that the numbers say. Everything here is only a picture: how many do what comes from outside, as it will from the simulation.
import type { Point } from '../../../../game/packages/hex/src/index.ts';
import { cellAt, cellToId, isInside, neighbours } from '../../../../game/packages/hex/src/index.ts';
import type { Workers } from '../../../../game/packages/sim/src/jobs.ts';
import { shareWorkers } from '../../../../game/packages/sim/src/jobs.ts';
import { Container, Sprite } from 'pixi.js';
import type { Texture } from 'pixi.js';
import { decorate } from '../../../../game/apps/client/src/render/decoration.ts';
import { luckOf } from '../../../../game/apps/client/src/render/dress.ts';
import { centre, HEX_UNITS } from '../../../../game/apps/client/src/render/map-units.ts';
import { measureRivers } from '../../../../game/apps/client/src/render/near-rivers.ts';
import type { Course } from '../../../../game/apps/client/src/render/road-course.ts';
import type { Line } from '../../../../game/apps/client/src/render/road-line.ts';
import { beside, measureLine, pointAt } from '../../../../game/apps/client/src/render/road-line.ts';
import { riverLines } from '../../../../game/apps/client/src/render/rivers.ts';
import type { MapHome, SampleMap } from '../../../../game/apps/client/src/render/sample-map.ts';
import type { Circle } from '../../../../game/apps/client/src/render/settlement-layout.ts';
import { layoutOf, roomOfCamp } from '../../../../game/apps/client/src/render/settlement-layout.ts';
import type { Atlas } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import { ATLAS_SCALE } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import { personAt } from '../../../../game/apps/client/src/render/sprites/people.ts';
import type { Thing } from './things.ts';
import { THING_SCALE } from './things.ts';

/** Everyone in places of up to 30 people. Above that one more for every five, and never more than 60. */
export const drawnOf = (people: number): number => (people <= 30 ? people : Math.min(60, 30 + Math.round((people - 30) / 5)));
export interface Count { key: string; real: number; drawn: number }
export const REST = 'rest';
export const keyOf = (job: Workers): string => (job.kind === 'gather' ? job.resource : job.kind === 'craft' ? job.recipe : job.kind);

/** Which jobs the drawn people have: the same mix as the real ones, and nobody's job is left out. */
export function countsOf(people: number, jobs: readonly Workers[]): Count[] {
  const real = [...jobs.map((job) => ({ key: keyOf(job), real: job.workers })), { key: REST, real: people - jobs.reduce((sum, { workers }) => sum + workers, 0) }].filter((each) => each.real > 0);
  const many = drawnOf(people), shared = shareWorkers(many, real.map(({ key, real }) => ({ kind: 'gather', resource: key, share: real })));
  const out = real.map((each) => ({ ...each, drawn: shared.find((job) => keyOf(job) === each.key)?.workers ?? 0 }));
  for (const each of out) if (each.drawn === 0) { out.reduce((a, b) => (b.drawn > a.drawn ? b : a)).drawn--; each.drawn = 1; }
  return out;
}

interface Way { tool?: Thing; load?: Thing; /** How the work looks. */ act: 'swing' | 'bend' | 'stalk' | 'still'; /** How long they stay, in seconds. */ stay: number }
/** How each job looks. */
export const WAYS: Readonly<Record<string, Way>> = {
  berries: { load: 'berries', act: 'bend', stay: 8 }, wild_grain: { tool: 'sickle', load: 'grain', act: 'bend', stay: 8 }, grain: { tool: 'sickle', load: 'grain', act: 'bend', stay: 9 },
  wood: { tool: 'axe', load: 'logs', act: 'swing', stay: 8 }, game: { tool: 'spear', load: 'game', act: 'stalk', stay: 11 }, fish: { tool: 'net', load: 'fish', act: 'swing', stay: 10 },
  stone: { tool: 'hammer', load: 'stone', act: 'swing', stay: 9 }, clay: { tool: 'stick', load: 'clay', act: 'bend', stay: 7 }, reeds: { tool: 'sickle', load: 'reeds', act: 'bend', stay: 7 },
  flint_tools: { tool: 'hammer', load: 'bundle', act: 'swing', stay: 14 }, baskets: { load: 'basket', act: 'bend', stay: 14 }, smoked_food: { load: 'fish', act: 'bend', stay: 14 }, hide_clothing: { tool: 'stick', load: 'hide', act: 'bend', stay: 14 }, charcoal: { tool: 'stick', load: 'bundle', act: 'bend', stay: 14 },
  learn: { act: 'still', stay: 20 }, [REST]: { act: 'still', stay: 7 },
};
const WORKSHOP: Readonly<Record<string, string>> = { flint_tools: 'knappers_hut', baskets: 'weaver_hut', smoked_food: 'smokehouse', hide_clothing: 'tannery', charcoal: 'charcoal_kiln' };
const GROWN = [0, 1, 2, 3, 5, 6, 8, 9], ANY = [4, 2, 7, 9, 0, 4, 5, 7, 1, 3], WALKING = 30, LOADED = 24;

/** The land around a place, measured from its fire. */
class Around {
  readonly home: MapHome; readonly map: SampleMap; readonly middle: Point; #toRiver: (at: Point) => number; readonly solid: Circle[]; readonly layout; readonly store: Point;
  constructor(home: MapHome, map: SampleMap) {
    this.home = home; this.map = map; this.middle = centre(home.cell); this.layout = layoutOf(home, map); this.#toRiver = measureRivers(riverLines(map));
    const tents: Circle[] = home.first ? [[-34, -14, 15], [2, -31, 16], [36, -12, 15], [0, 3, 13]] : [[4, -25, 13], [-24, -13, 13], [30, -11, 13], [0, 4, 10]];
    this.solid = [...tents, ...this.layout.buildings.map(({ x, y, size }): Circle => [x, y, 17 * size + 3])];
    const house = this.buildings('storehouse')[0]; this.store = house ? { x: house.x, y: house.y + 15 } : home.first ? { x: 52, y: 20 } : { x: 24, y: 21 };
  }
  buildings(id: string) { return this.layout.buildings.filter(({ of }) => this.home.buildings[of] === id); }
  river({ x, y }: Point): number { return this.#toRiver({ x: x + this.middle.x, y: y + this.middle.y }); }
  ground({ x, y }: Point): string | undefined { const cell = cellAt({ x: (x + this.middle.x) * HEX_UNITS, y: (y + this.middle.y) * HEX_UNITS }); return isInside(this.map.size, cell) ? this.map.regions[cellToId(this.map.size, cell)]?.terrain : undefined; }
  /** Whether people get there on dry feet. */
  isReached(to: Point): boolean { const from = this.store; for (let u = 0; u <= 1; u += 0.04) { const at = { x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u }; if (this.river(at) < 8 || this.ground(at) === 'water') return false; } return true; }
  hasRoom({ x, y }: Point, wide: number): boolean { return [...roomOfCamp(this.home), ...this.layout.kept].every(([a, b, r]) => Math.hypot(x - a, y - b) > r + wide); }
  /** Goes around tents and houses, like a string that is pulled straight. */
  way(from: Point, to: Point): Line {
    const many = Math.max(3, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 6)), far = (p: Point, [x, y, r]: Circle): boolean => Math.hypot(p.x - x, p.y - y) > r, solid = this.solid.filter((each) => far(from, each) && far(to, each));
    let line = Array.from({ length: many + 1 }, (_, i) => ({ x: from.x + ((to.x - from.x) * i) / many, y: from.y + ((to.y - from.y) * i) / many }));
    for (let round = 0; round < 90; round++) line = line.map((p, i) => {
      const a = line[i - 1], b = line[i + 1]; if (!a || !b) return p; let x = p.x + ((a.x + b.x) / 2 - p.x) * 0.5, y = p.y + ((a.y + b.y) / 2 - p.y) * 0.5;
      for (const [cx, cy, r] of solid) { const d = Math.hypot(x - cx, y - cy) || 1; if (d < r + 2) { x += ((x - cx) / d) * (r + 2 - d); y += ((y - cy) / d) * (r + 2 - d); } } return { x, y };
    });
    return measureLine(line);
  }
  /** Good places for a job, the nearest first. */
  spots(key: string): Point[] {
    const { cell, first } = this.home, apart = (all: Point[], wide: number): Point[] => all.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)).reduce<Point[]>((kept, p) => (kept.every((k) => Math.hypot(k.x - p.x, k.y - p.y) > wide) ? [...kept, p] : kept), []);
    const workshop = WORKSHOP[key]; if (workshop) return this.buildings(workshop).map(({ x, y, size }) => ({ x: x - 4, y: y + 15 * size + 4 }));
    if (key === 'grain') return this.layout.fields.flatMap(({ x, y }) => [{ x: x - 4, y: y - 2 }, { x: x + 4, y: y + 4 }]).filter((p) => this.isReached(p));
    if (key === 'berries' && first) return [{ x: -62, y: 36 }, { x: -76, y: 26 }, { x: -50, y: 52 }];
    if (key === 'learn') { const ring = this.ring(18, 90).filter((p) => this.hasRoom(p, 10) && this.river(p) > 20); return first ? [{ x: 40, y: 34 }] : ring.slice(0, 1); }
    const nearby = [cell, ...neighbours(cell)], regions = (key === 'stone' ? [...nearby, ...nearby.flatMap((each) => neighbours(each))] : nearby).filter((each) => isInside(this.map.size, each)).map((each) => this.map.regions[cellToId(this.map.size, each)]!);
    if (key === 'wood' || key === 'stone') {
      const { near } = decorate(this.map), wanted = key === 'wood' ? /^(leafy|fir)/ : /^(hill|peak)/, side = key === 'wood' ? 8 : 4;
      return apart([...new Set(regions)].flatMap(near).filter(({ name }) => wanted.test(name)).map(({ x, y, size }) => ({ x: x - this.middle.x - side * size, y: y - this.middle.y + (key === 'wood' ? 1 : 11 * size) })).filter((p) => this.isReached(p)), 13);
    }
    const ring = this.ring(40, 150).filter((p) => this.hasRoom(p, 5) && this.isReached(p));
    if (key === 'fish' || key === 'clay' || key === 'reeds') return apart(ring.filter((p) => this.river(p) < 13 || [[14, 0], [-14, 0], [0, 12], [0, -12]].some(([a, b]) => this.ground({ x: p.x + a!, y: p.y + b! }) === 'water')), 13).filter((_, i) => i % 3 === ['fish', 'clay', 'reeds'].indexOf(key));
    if (key === 'game') return apart(ring.filter((p) => this.ground(p) === 'forest'), 26);
    return apart(ring.filter((p) => this.ground(p) === 'plains' && this.river(p) > 18), 20).filter((_, i) => i % 2 === (key === 'berries' ? 0 : 1));
  }
  ring(from: number, to: number): Point[] { const { col, row } = this.home.cell, start = luckOf(col, row, 54) * 6.28, out: Point[] = []; for (let away = from; away < to; away += 6) for (let i = 0; i < 28; i++) { const angle = start + (i / 28) * 6.283 + away; out.push({ x: Math.cos(angle) * away, y: Math.sin(angle) * away * 0.9 }); } return out; }
}

/** One person, with what they hold and carry. */
class Figure {
  readonly root = new Container(); look: number; #atlas: Atlas; #things: Record<Thing, Texture>; #body: Sprite; #tool = new Sprite(); #load = new Sprite();
  constructor(atlas: Atlas, things: Record<Thing, Texture>, look: number, size: number) { this.look = look; this.#atlas = atlas; this.#things = things; this.#body = new Sprite(atlas.textures[personAt(look, undefined)]); this.#body.scale.set(1 / ATLAS_SCALE); for (const each of [this.#tool, this.#load]) { each.scale.set(1 / THING_SCALE); each.anchor.set(0.5); } this.root.scale.set(size); this.root.addChild(this.#body, this.#tool, this.#load); }
  pose({ phase, lean = 0, tool, turn = 0, load, left, pull }: { phase?: number | undefined; lean?: number; tool?: Thing | undefined; turn?: number; load?: Thing | undefined; left: boolean; pull?: boolean }): void {
    this.#body.texture = this.#atlas.textures[personAt(this.look, phase)]; this.#body.rotation = lean; const size = Math.abs(this.root.scale.y); this.root.scale.x = left ? -size : size;
    this.#tool.visible = Boolean(tool) && !load; if (tool) this.#tool.texture = this.#things[tool]; this.#tool.position.set(4 + lean * 4, -0.5); this.#tool.rotation = turn;
    this.#load.visible = Boolean(load) && !pull; if (!load) return; this.#load.texture = this.#things[load];
    // Long things lie on the shoulder, fish hang in front, and the rest is carried on the back.
    const [x, y, r] = load === 'logs' ? [0, -6.4, -0.12] : load === 'game' ? [0, -5.6, 0] : load === 'fish' ? [3, 0.4, 0] : load === 'berries' || load === 'clay' || load === 'stone' ? [4.4, 0.4, 0] : [-4.2, -2.4, -0.16]; this.#load.position.set(x, y); this.#load.rotation = r;
  }
}
interface Villager { key: string; figure: Figure; line: Line; number: number; start: number; x: number; y: number; placed: boolean }

/** The people of one place. */
export class Crowd {
  readonly around: Around; counts: Count[] = []; #layer: Container; #size: number; #people: Villager[] = []; #spots = new Map<string, Point[]>(); #make: (look: number) => Figure;
  constructor(home: MapHome, map: SampleMap, layer: Container, atlas: Atlas, things: Record<Thing, Texture>) { this.around = new Around(home, map); this.#layer = layer; this.#size = home.first ? 1 : 0.7; this.#make = (look) => new Figure(atlas, things, look, this.#size); }
  /** Takes in who does what. Those whose job goes on keep going. */
  show(people: number, jobs: readonly Workers[]): void {
    this.counts = countsOf(people, jobs); const wanted = new Map(this.counts.filter(({ key }) => key !== 'haul').map(({ key, drawn }) => [key, drawn])), free: Villager[] = [];
    this.#people = this.#people.filter((each) => { const left = wanted.get(each.key) ?? 0; if (left > 0) { wanted.set(each.key, left - 1); return true; } free.push(each); return false; });
    for (const [key, many] of wanted) for (let i = 0; i < many; i++) {
      const number = this.#people.filter((each) => each.key === key).length, looks = key === REST ? ANY : GROWN, look = looks[(number * 3 + key.length + this.around.home.id) % looks.length]!, old = free.pop(), figure = old?.figure ?? this.#make(look); figure.look = look; if (!old) this.#layer.addChild(figure.root);
      this.#people.push({ key, figure, number, line: this.#line(key, number), start: luckOf(number, key.length * 31 + key.charCodeAt(0), this.around.home.id + 3) * 60, x: old?.x ?? 0, y: old?.y ?? 20, placed: Boolean(old) });
    }
    for (const { figure } of free) figure.root.destroy({ children: true });
  }
  #line(key: string, number: number): Line {
    const { around } = this, { store, layout, home } = around, luck = (n: number): number => luckOf(number, n, home.id * 7 + key.length);
    if (key === REST) {
      const angle = (number * 2.4) % 6.283, ring = home.first ? [26, 14] : [19, 12], seat = { x: Math.cos(angle) * ring[0]!, y: 7 + Math.sin(angle) * ring[1]! }, houses = around.buildings('house'), door = houses[(number * 5) % Math.max(1, houses.length)];
      return around.way(seat, door ? { x: door.x, y: door.y + 16 * door.size } : { x: seat.x * 1.7, y: seat.y + 16 });
    }
    let spots = this.#spots.get(key); if (!spots) this.#spots.set(key, (spots = around.spots(key).slice(0, 24).filter((to) => around.way(store, to).points.every((at) => around.river(at) > 7)))); const spot = spots[number % Math.max(1, spots.length)];
    if (key === 'learn') { const at = spot ?? { x: 0, y: 30 }, angle = 0.5 + number * 0.9; return around.way(store, number === 0 ? at : { x: at.x + Math.cos(angle) * 11, y: at.y + 3 + Math.sin(angle) * 6 }); }
    if (!spot) { lost.add(`${home.name}: ${key}`); return around.way(store, { x: store.x + 14, y: store.y + 10 }); }
    const again = Math.floor(number / spots.length), [dx, dy] = [[7, 4], [-7, -4], [-7, 4], [7, -4]].find(([a, b]) => around.river({ x: spot.x + a! * again, y: spot.y + b! * again }) > 8) ?? [0, 0]; return around.way({ x: store.x + (luck(1) - 0.5) * 14, y: store.y + luck(2) * 6 }, { x: spot.x + again * dx!, y: spot.y + again * dy! });
  }
  animate(time: number, seconds: number, still: boolean, seen: boolean): void {
    for (const each of this.#people) {
      const { key, line, figure, number, start } = each; figure.root.visible = seen; if (!seen) { each.placed = false; continue; }
      const way = WAYS[key]!, child = figure.look === 4 || figure.look === 7, pace = key === REST && child ? 42 : WALKING, out = line.length / pace, stay = way.stay + (number % 4), back = line.length / (key === REST ? pace : LOADED), wait = key === REST ? (child ? 2 : 12 + number % 7) : 1.6, all = out + stay + back + wait, t = still ? out + 1 : (time + start) % all;
      const along = t < out ? t * pace : t < out + stay ? line.length : t < out + stay + back ? line.length * (1 - (t - out - stay) / back) : 0, working = t >= out && t < out + stay, coming = t >= out + stay && t < out + stay + back;
      let { x, y, turn } = pointAt(line, along); let left = Math.cos(turn) < 0; if (coming) left = !left; if (working && key === 'wood') left = false;
      if (working && !still) { if (way.act === 'stalk') { const go = (t - out) * 0.55 + number; x += Math.sin(go) * 11 - Math.sin(number) * 11; left = Math.cos(go) < 0; } else if (key === 'grain' || key === 'wild_grain') x += Math.sin((t - out) * 0.5) * 5; }
      // Whoever got another job walks over from where they are.
      const away = Math.hypot(x - each.x, y - each.y), share = !each.placed || still ? 1 : Math.min(1, (60 * seconds) / (away || 1)), moving = !still && seconds > 0 && (share < 1 || (t < out || coming || (working && way.act === 'stalk'))); each.placed = true; if (share < 1) left = x < each.x; each.x += (x - each.x) * share; each.y += (y - each.y) * share;
      const beat = still ? 0.4 : Math.sin(time * (way.act === 'swing' ? 4.6 : 2.6) + number * 1.7), busy = working && share === 1, tool = coming || (key === 'learn') ? undefined : way.tool;
      figure.pose({ phase: moving ? time * 6 + number : undefined, lean: busy && way.act === 'bend' ? 0.16 + beat * 0.1 : busy && way.act === 'swing' ? beat * 0.07 : 0, tool, turn: busy ? (way.act === 'swing' ? 0.35 + beat * 0.85 : way.act === 'bend' ? 0.9 + beat * 0.35 : 0.25) : 0.3, load: coming && key !== REST ? way.load : undefined, left });
      figure.root.position.set(each.x, each.y); figure.root.zIndex = each.y + 5 * this.#size;
    }
  }
  /** For checking: where everybody is, in map units. */
  get places(): { key: string; x: number; y: number }[] { const { middle } = this.around; return this.#people.map(({ key, x, y }) => ({ key, x: x + middle.x, y: y + middle.y })); }
}
/** Jobs that found no fitting land. Empty when the made-up jobs fit the map. */
export const lost = new Set<string>();

interface Carrier { root: Container; figure: Figure; cart: Sprite; line: Line; start: number; out: Thing; back: Thing }
const GOODS: readonly Thing[] = ['bundle', 'basket', 'logs', 'grain', 'berries', 'hide', 'clay'];
/** People who take goods from store to store: on their backs, and with carts once the wheel is known. */
export class Carriers {
  #people: Carrier[] = []; #layer: Container; #make: (look: number) => Carrier; wheel = false;
  constructor(layer: Container, atlas: Atlas, things: Record<Thing, Texture>) {
    this.#layer = layer;
    this.#make = (look) => { const root = new Container(), cart = new Sprite(atlas.textures.cart), figure = new Figure(atlas, things, look, 0.7); cart.scale.set(0.72 / ATLAS_SCALE); root.addChild(cart, figure.root); return { root, cart, figure, line: measureLine([{ x: 0, y: 0 }, { x: 1, y: 0 }]), start: 0, out: 'bundle', back: 'basket' }; };
  }
  /** `many` is how many carriers each place has on the map. */
  show(crowds: readonly Crowd[], courses: readonly Course[], many: (crowd: Crowd) => number): void {
    for (const { root } of this.#people) root.destroy({ children: true }); this.#people = []; let n = 0;
    for (const crowd of crowds) {
      const from = crowd.around, ways = courses.flatMap((course) => crowds.flatMap((other) => { if (other === crowd) return []; const line = between(from, other.around, course); return line ? [line] : []; }));
      for (let i = 0; i < many(crowd) && ways.length; i++) { const c = this.#make(GROWN[(n * 5 + 1) % GROWN.length]!); c.line = ways[i % ways.length]!; c.start = luckOf(i, n, 9) * 90; c.out = GOODS[n % GOODS.length]!; c.back = GOODS[(n + 3) % GOODS.length]!; this.#layer.addChild(c.root); this.#people.push(c); n++; }
    }
  }
  animate(time: number, still: boolean, seen: boolean): void {
    for (const { root, figure, cart, line, start, out, back } of this.#people) {
      root.visible = seen; if (!seen) continue; const pace = this.wheel ? 36 : LOADED, go = line.length / pace, all = 2 * go + 4, t = still ? start % go : (time + start * 3) % all, going = t < go + 2, along = going ? Math.min(line.length, t * pace) : Math.max(0, line.length - (t - go - 2) * pace);
      // Everybody keeps to their right, so that those who meet pass each other.
      const { x, y } = beside(line, along, going ? 3 : -3), { turn } = pointAt(line, along), left = Math.cos(turn) < 0 === going, walking = !still && along > 0 && along < line.length;
      figure.pose({ phase: walking ? time * 6 + start : undefined, load: going ? out : back, left, pull: this.wheel }); cart.visible = this.wheel; cart.scale.x = ((left ? -1 : 1) * 0.72) / ATLAS_SCALE; cart.position.set(0, 0); figure.root.position.set(this.wheel ? (left ? -12 : 12) : 0, this.wheel ? -0.6 : -3); root.position.set(x, y); root.zIndex = y;
    }
  }
  get places(): { x: number; y: number }[] { return this.#people.map(({ root }) => ({ x: root.x, y: root.y })); }
  get count(): number { return this.#people.length; }
}
/** From one store to the other along a road that joins both places. */
function between(a: Around, b: Around, { points }: Course): Line | undefined {
  const [first, last] = [points[0]!, points.at(-1)!], near = (p: Point, { middle }: Around): boolean => Math.hypot(p.x - middle.x, p.y - middle.y) < 130, turned = near(first, b) && near(last, a); if (!turned && !(near(first, a) && near(last, b))) return undefined;
  const road = turned ? [...points].reverse() : [...points], inside = ({ middle, store, way }: Around, to: Point, self: Around): Point[] => way.call(self, store, { x: to.x - middle.x, y: to.y - middle.y }).points.map(({ x, y }) => ({ x: x + middle.x, y: y + middle.y }));
  return measureLine([...inside(a, road[0]!, a).slice(0, -1), ...road, ...inside(b, road.at(-1)!, b).reverse().slice(1)]);
}
