// Lets PixiJS run on pages that do not allow code built from text.
import 'pixi.js/unsafe-eval';
// The mockup of roads: the game's own map, camps and houses, with made-up roads that are laid bit by bit.
import { Container, Graphics, Rectangle, Sprite } from 'pixi.js';
import { Camera } from '../../../../game/apps/client/src/render/camera.ts';
import { connectCameraInput } from '../../../../game/apps/client/src/render/camera-input.ts';
import { centre } from '../../../../game/apps/client/src/render/map-units.ts';
import { MapView } from '../../../../game/apps/client/src/render/map-view.ts';
import type { MapHome } from '../../../../game/apps/client/src/render/sample-map.ts';
import { campMap } from '../../../../game/apps/client/src/render/sample-map.ts';
import { ATLAS_SCALE } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import { personAt } from '../../../../game/apps/client/src/render/sprites/people.ts';
import { Stage } from '../../../../game/apps/client/src/render/stage.ts';
import { currentThemeName, THEMES } from '../../../../game/apps/client/src/theme.ts';
import type { Laid, Seen } from './draw-road.ts';
import { drawRoad, drawStone } from './draw-road.ts';
import type { Way } from './ways.ts';
import { pointAt, wayOf } from './ways.ts';

const at = (col: number, row: number) => ({ col, row });
const home = (id: number, name: string, col: number, row: number, people: number, buildings: string[]): MapHome => ({ id, name, civ: 0, tier: 'camp', people, cell: at(col, row), regions: 1, first: id === 0, buildings });
const map = campMap(); delete map.smoke; map.places = [];
map.homes = [home(0, 'Ashvale', 5, 6, 34, ['house', 'house', 'storehouse', 'house', 'knappers_hut', 'house']), home(1, 'Oakridge', 4, 4, 18, ['house', 'house', 'storehouse']), home(2, 'Stonegate', 7, 3, 14, ['house']), home(3, 'Riverbend', 8, 6, 16, ['house', 'house'])];
for (const region of map.regions) { region.fog = region.fog === 'hidden' ? 'dimmed' : 'clear'; if (map.homes.some(({ cell }) => cell.col === region.cell.col && cell.row === region.cell.row)) region.owner = 0; }

/** Seconds of work for each region a road crosses. Made up for this page: the rules do not say it yet. */
const PER_REGION = 9, FADE = 1.2;
interface Road { way: Way; regions: number; state: Laid; strength: number; cut: boolean; near: Graphics; close: Graphics; far: Graphics }
const WAYS = [[at(5, 6), at(4, 5), at(4, 4)], [at(5, 6), at(6, 6), at(7, 6), at(8, 6)], [at(4, 4), at(5, 3), at(6, 3), at(7, 3)]];
const ways = WAYS.map((cells) => wayOf(cells, map));
Object.assign(globalThis, { ROAD_ROOM: ways.flatMap((way) => way.points.map(({ x, y }) => ({ x, y, wide: 12 }))) });

const stage = await Stage.open(document.getElementById('map')!), view = new MapView(map, stage.atlas, stage.theme, stage.sharpness), camera = new Camera(view.bounds), world = view.root.children[0] as Container;
const under = new Container(), people = new Container({ sortableChildren: true }); world.addChildAt(under, 1); world.addChildAt(people, 3);
const roads: Road[] = ways.map((way, i) => ({ way, regions: WAYS[i]!.length - 1, state: { laid: 0, paved: 0, planned: false, paving: false }, strength: 1, cut: false, near: under.addChild(new Graphics()), close: under.addChild(new Graphics()), far: under.addChild(new Graphics()) }));
let farZoom = 0.5, theme = stage.theme, dark = currentThemeName() === 'dark', time = 0, paused = false, pace = 1;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const redraw = (road: Road): void => { for (const seen of ['near', 'close', 'far'] as const) drawRoad(road[seen].clear(), road.way, road.state, theme, seen as Seen, farZoom); };

/** What each of the two teams does, in order. */
type Job = { road: number; act: 'lay' | 'pave' };
const PLAN: readonly Job[][] = [[{ road: 1, act: 'lay' }], [{ road: 0, act: 'lay' }, { road: 0, act: 'pave' }]];
interface Worker { look: number; s: Sprite; stone: Graphics; x: number; y: number }
interface Team { job: number; people: Worker[]; /** The one who fetches stones: how far along the road, and which way. */ along: number; back: boolean }
const teams: Team[] = PLAN.map((_, t) => ({ job: 0, along: 0, back: false, people: [0, 1, 2].map((p) => { const s = people.addChild(new Sprite(stage.atlas.textures.hut)), stone = people.addChild(new Graphics()); s.scale.set(0.7 / ATLAS_SCALE); return { look: [1, 5, 3, 6, 2, 8][t * 3 + p]!, s, stone, x: 0, y: 0 }; }) }));
const paintStones = (): void => teams.forEach((team, t) => { for (const { stone } of team.people) drawStone(stone.clear(), theme, PLAN[t]![team.job]?.act === 'pave'); });

function work(team: Team, t: number, seconds: number): void {
  const job = PLAN[t]![team.job], road = job && roads[job.road]!;
  for (const { s, stone } of team.people) { s.visible = Boolean(road); stone.visible = false; }
  if (!job || !road) return;
  const { way, state } = road, key = job.act === 'lay' ? 'laid' : 'paved'; if (road.cut) { finish(team); return; }
  if (seconds > 0) { state[job.act === 'lay' ? 'planned' : 'paving'] = true; state[key] = Math.min(way.length, state[key] + (seconds * way.length) / (road.regions * PER_REGION)); redraw(road); }
  const front = state[key];
  const put = (w: Worker, s: number, side: number, step: number | undefined): void => { const p = pointAt(way, s); w.x = p.x - Math.sin(p.turn) * side; w.y = p.y + Math.cos(p.turn) * side; w.s.texture = stage.atlas.textures[personAt(w.look, calm ? undefined : step)]; w.s.position.set(w.x, w.y - 3); w.s.zIndex = w.y; };
  const [a, b, c] = team.people as [Worker, Worker, Worker], beat = Math.abs(Math.sin(time * 6)) * 0.9, other = Math.abs(Math.sin(time * 5 + 1)) * 0.9;
  put(a, front + 4, -7, beat); put(b, front - 1, 7.5, other);
  // Along the finished part to the place for the next stone, and back to the front with it.
  const walk = 30 * seconds; if (team.back) { team.along = Math.min(front - 6, team.along + walk); if (team.along >= front - 6.5) team.back = false; } else { team.along -= walk; if (team.along <= Math.max(0, front - 75)) team.back = true; }
  team.along = Math.max(0, team.along); put(c, team.along, 1, time * 7); c.stone.visible = team.back; c.stone.position.set(c.x, c.y - 12.5); c.stone.zIndex = c.y + 0.1;
  if (front >= way.length) { state.planned = state.paving = false; redraw(road); finish(team); }
}
const finish = (team: Team): void => { team.job++; team.along = 0; team.back = false; paintStones(); };
function again(): void {
  for (const team of teams) Object.assign(team, { job: 0, along: 0, back: false });
  roads.forEach((road, i) => { road.cut = false; road.strength = 1; road.state = { laid: i === 2 ? road.way.length : 0, paved: 0, planned: false, paving: false }; redraw(road); }); paintStones(); cutButton();
}

const ZOOMS = { Strategic: 0.5, Regional: 0.9, Close: 1.45, Nearest: 2.6 } as const, middle = centre(at(6, 5));
const go = (zoom: number, x = middle.x, y = middle.y): void => { camera.stopZoom(); camera.zoomTo(zoom); camera.lookAt(x, y); };
/** Goes to where a road is being laid, or to the middle of it. */
const goTo = (road: number, zoom: number, s?: number): void => { const { way, state } = roads[road]!, p = pointAt(way, s ?? (state.paving ? state.paved : state.planned ? state.laid : way.length / 2)); go(zoom, p.x, p.y); };
stage.app.stage.addChild(view.root);
const fit = (): void => camera.resize(stage.app.screen.width, stage.app.screen.height);
camera.smooth = !calm; fit(); go(innerWidth < 700 ? 0.9 : 1.45); view.showLevel(camera.level); camera.onLevelChange((level) => view.showLevel(level)); stage.app.renderer.on('resize', fit);

/** The close pictures below the map, drawn by the same code on a piece of plain ground. */
const CARDS: Record<string, Partial<Laid> & { bridge?: boolean }> = { dirt: { laid: 1 }, laying: { laid: 0.55, planned: true }, paved: { laid: 1, paved: 1 }, paving: { laid: 1, paved: 0.55, paving: true }, bridge: { laid: 1, bridge: true } };
function cards(): void {
  for (const [name, { laid = 0, paved = 0, planned = false, paving = false, bridge }] of Object.entries(CARDS)) {
    const points = Array.from({ length: 41 }, (_, i) => ({ x: i * 4 - 4, y: 31 + Math.sin(i / 7) * 9 })), line: number[] = [0]; points.forEach((p, i) => { const q = points[i - 1]; if (q) line.push(line[i - 1]! + Math.hypot(p.x - q.x, p.y - q.y)); });
    const length = line.at(-1)!, way: Way = { points, at: line, length, bridges: bridge ? [{ from: length / 2 - 11, to: length / 2 + 11 }] : [] }, box = new Container(), g = new Graphics();
    g.rect(0, 0, 150, 62).fill(theme.plains); if (bridge) { g.moveTo(82, -5).lineTo(66, 67).stroke({ color: theme.water, width: 12 }); g.moveTo(82, -5).lineTo(66, 67).stroke({ color: theme.water2, width: 3 }); }
    drawRoad(g, way, { laid: laid * length, paved: paved * length, planned, paving }, theme, 'close'); box.addChild(g);
    const canvas = stage.app.renderer.extract.canvas({ target: box, frame: new Rectangle(0, 0, 150, 62), resolution: 6 }) as HTMLCanvasElement, shown = document.querySelector<HTMLCanvasElement>(`canvas[data-card="${name}"]`)!;
    shown.width = 900; shown.height = 372; shown.getContext('2d')!.drawImage(canvas, 0, 0, 900, 372); box.destroy({ children: true });
  }
}
const button = (id: string) => document.getElementById(id) as HTMLButtonElement;
const cutButton = (): void => { button('cut').setAttribute('aria-pressed', String(roads[2]!.cut)); button('cut').textContent = roads[2]!.cut ? 'Put the road back' : 'Cut a road'; };
const paint = (): void => { theme = THEMES[dark ? 'dark' : 'light']; document.documentElement.dataset.theme = dark ? 'dark' : 'light'; stage.atlas.paint(theme); view.paint(theme, stage.sharpness); stage.app.renderer.background.color = theme.fog; roads.forEach(redraw); paintStones(); cards(); button('dark').setAttribute('aria-pressed', String(dark)); };
again(); paint(); stage.onPaint(paint);
const press = (id: string, act: () => boolean | void): void => { button(id).onclick = () => { const on = act(); if (on !== undefined) button(id).setAttribute('aria-pressed', String(on)); }; };
press('dark', () => { dark = !dark; paint(); }); press('pause', () => (paused = !paused)); press('fast', () => { pace = pace === 1 ? 3 : 1; return pace === 3; }); press('again', again);
press('cut', () => { const road = roads[2]!; road.cut = !road.cut; cutButton(); if (road.cut) { const p = pointAt(road.way, road.way.length / 2), s = camera.toScreen(p.x, p.y); if (s.x < 0 || s.y < 0 || s.x > camera.width || s.y > camera.height) goTo(2, camera.zoom); } });
for (const b of document.querySelectorAll<HTMLElement>('[data-view]')) b.onclick = () => go(ZOOMS[b.dataset.view as keyof typeof ZOOMS]);

const move = connectCameraInput(document.getElementById('map')!, camera);
const draw = (real: number): void => {
  move(real); const seconds = paused ? 0 : real * pace; time += seconds; if (camera.smooth && !paused) view.animate(seconds);
  teams.forEach((team, t) => work(team, t, seconds));
  const { level } = camera, seen: Seen = level === 'Strategic' ? 'far' : level === 'Close' ? 'close' : 'near'; people.visible = seen !== 'far';
  if (seen === 'far' && Math.abs(camera.zoom - farZoom) > 0.01) { farZoom = camera.zoom; roads.forEach(redraw); }
  // A road that was cut is gone from the rules at once, and fades from the map.
  for (const road of roads) { road.strength = Math.min(1, Math.max(0, road.strength + ((road.cut ? -1 : 1) * real) / FADE)); for (const each of ['near', 'close', 'far'] as const) { road[each].visible = each === seen && road.strength > 0; road[each].alpha = road.strength; } }
  view.follow(camera);
};
stage.app.ticker.add((t) => draw(Math.min(0.05, t.elapsedMS / 1000)));
Object.assign(globalThis, { ready: true, go, goTo, skip: (s: number) => { for (let i = 0; i < s * 10; i++) draw(0.1); }, state: () => ({ roads: roads.map(({ way, state, strength }) => ({ ...state, length: way.length, bridges: way.bridges.length, strength })) }) });
