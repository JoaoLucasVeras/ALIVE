// Lets PixiJS run on pages that do not allow code built from text.
import 'pixi.js/unsafe-eval';
// The mockup of a living map: the game's own map, camps, houses and roads, with made-up jobs, and with seasons that run as in the game.
import { Container, Sprite } from 'pixi.js';
import type { Workers, WorkPlan } from '../../../../game/packages/sim/src/jobs.ts';
import { shareWorkers } from '../../../../game/packages/sim/src/jobs.ts';
import { cellToId } from '../../../../game/packages/hex/src/index.ts';
import { Camera } from '../../../../game/apps/client/src/render/camera.ts';
import { connectCameraInput } from '../../../../game/apps/client/src/render/camera-input.ts';
import { MIDDLE_WAY } from '../../../../game/apps/client/src/render/camp-life.ts';
import { centre } from '../../../../game/apps/client/src/render/map-units.ts';
import { MapView } from '../../../../game/apps/client/src/render/map-view.ts';
import { coursesOf } from '../../../../game/apps/client/src/render/road-course.ts';
import type { MapHome, RoadLink } from '../../../../game/apps/client/src/render/sample-map.ts';
import { campMap } from '../../../../game/apps/client/src/render/sample-map.ts';
import { ATLAS_SCALE } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import type { SpriteName } from '../../../../game/apps/client/src/render/sprites/catalogue.ts';
import { personAt } from '../../../../game/apps/client/src/render/sprites/people.ts';
import { Stage } from '../../../../game/apps/client/src/render/stage.ts';
import type { ThemeName } from '../../../../game/apps/client/src/theme.ts';
import { currentThemeName, THEMES } from '../../../../game/apps/client/src/theme.ts';
import { Carriers, Crowd, lost, WAYS } from './crowd.ts';
import type { Climate } from './seasons.ts';
import { CLIMATES, groundIn, SEASONS, SeasonSheet, themeBetween } from './seasons.ts';
import type { Thing } from './things.ts';
import { drawThing, makeThings } from './things.ts';

const at = (col: number, row: number) => ({ col, row }), houses = (n: number): string[] => Array.from({ length: n }, () => 'house');
const home = (id: number, name: string, col: number, row: number, people: number, buildings: string[]): MapHome => ({ id, name, civ: 0, tier: people >= 50 ? 'village' : 'camp', people, cell: at(col, row), regions: 1, first: id === 0, buildings });
const map = campMap(); delete map.smoke; map.places = []; map.coastlines = true;
map.homes = [
  home(0, 'Ashvale', 5, 6, 24, [...houses(2), 'storehouse', 'house', 'knappers_hut']),
  home(1, 'Oakridge', 4, 4, 80, [...houses(3), 'storehouse', 'farm', ...houses(3), 'smokehouse', 'weaver_hut', ...houses(3), 'farm', 'tannery', ...houses(3), 'charcoal_kiln', ...houses(2)]),
  home(2, 'Stonegate', 7, 3, 14, ['house', 'storehouse']), home(3, 'Riverbend', 8, 6, 18, [...houses(2), 'storehouse']),
];
for (const region of map.regions) { region.fog = region.fog === 'hidden' ? 'dimmed' : 'clear'; if (map.homes.some(({ cell }) => cell.col === region.cell.col && cell.row === region.cell.row)) region.owner = 0; }
const WAY_CELLS = [[at(5, 6), at(4, 5), at(4, 4)], [at(5, 6), at(6, 6), at(7, 6), at(8, 6)], [at(4, 4), at(5, 3), at(6, 3), at(7, 3)]];
map.roadLinks = WAY_CELLS.flatMap((cells) => cells.slice(1).map((b, i) => [cells[i]!, b] as const)).map(([a, b], id): RoadLink => (cellToId(map.size, a) < cellToId(map.size, b) ? { id, from: a, to: b } : { id, from: b, to: a }));

/** What each place wants done. Made up: in the game the civilisation's AI decides it. */
const gather = (resource: string, share: number) => ({ kind: 'gather', resource, share }) as const, craft = (recipe: string, share: number) => ({ kind: 'craft', recipe, share }) as const, haul = (share: number) => ({ kind: 'haul', share }) as const, learn = (share: number) => ({ kind: 'learn', share }) as const;
const FOCUS: Record<string, WorkPlan> = {
  even: [gather('grain', 20), gather('wood', 14), gather('game', 10), gather('berries', 8), gather('wild_grain', 5), craft('smoked_food', 6), craft('baskets', 4), craft('hide_clothing', 4), craft('charcoal', 3), haul(14), learn(12)],
  food: [gather('grain', 36), gather('wood', 7), gather('game', 18), gather('berries', 15), gather('wild_grain', 6), craft('smoked_food', 6), craft('baskets', 2), haul(10), learn(4)],
  wood: [gather('grain', 14), gather('wood', 44), gather('game', 5), gather('berries', 5), craft('charcoal', 8), haul(18), learn(6)],
};
const PLANS: Record<number, WorkPlan> = {
  0: [gather('berries', 3), gather('wood', 3), gather('game', 2), gather('fish', 2), gather('clay', 1), gather('reeds', 1), craft('flint_tools', 1), haul(2)],
  2: [gather('stone', 4), gather('wood', 2), gather('game', 1), haul(1)], 3: [gather('game', 3), gather('wild_grain', 3), gather('berries', 2), gather('wood', 1), haul(2)],
};
const NAMES: Record<string, string> = { berries: 'Picking berries', wild_grain: 'Cutting wild grain', grain: 'Farming grain', wood: 'Cutting wood', game: 'Hunting', fish: 'Fishing', stone: 'Breaking stone', clay: 'Digging clay', reeds: 'Cutting reeds', flint_tools: 'Making flint tools', baskets: 'Weaving baskets', smoked_food: 'Smoking food', hide_clothing: 'Making clothes', charcoal: 'Burning charcoal', haul: 'Carrying goods', learn: 'Learning', rest: 'At home: children, old people, helpers' };

const stage = await Stage.open(document.getElementById('map')!), view = new MapView(map, stage.atlas, stage.theme, stage.sharpness), camera = new Camera(view.bounds), world = view.root.children[0] as Container, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Nobody holds a torch or a basket for strangers here: everybody on the map has a job or a place at home.
view.showLife({ ...MIDDLE_WAY, neighbours: 2 });
const roots = (world.children[7] as Container).children as Container[]; if (roots.length !== map.homes.length) throw new Error('The camps are not where this page looks for them');
let dark = currentThemeName() === 'dark', time = 0, paused = false, pace = 1, village = 80, focus = 'even'; const which = (): ThemeName => (dark ? 'dark' : 'light');
const things = makeThings(stage.theme), sheet = new SeasonSheet(stage.atlas), onRoads = new Container({ sortableChildren: true }); world.addChildAt(onRoads, 4);
const crowds = map.homes.map((each, i) => new Crowd(each, map, each.first ? (roots[i]!.children.at(-1) as Container) : roots[i]!, stage.atlas, things.textures)), carriers = new Carriers(onRoads, stage.atlas, things.textures), courses = coursesOf(map);

/** Smoke over hearths and workshops. In the cold more homes keep their fire going. */
const LIT = [0.7, 0.45, 0.75, 1], puffs: { sprite: Sprite; x: number; y: number; start: number; strong: number; lit: number; key?: string; home: number }[] = [];
map.homes.forEach((each, h) => {
  const layer = roots[h]!.addChild(new Container()); layer.zIndex = 1e6; const { layout } = crowds[h]!.around; let n = 0;
  for (const { of, x, y, size } of layout.buildings) {
    const what = each.buildings[of]!, key = what === 'house' ? undefined : { smokehouse: 'smoked_food', charcoal_kiln: 'charcoal' }[what]; if (what !== 'house' && !key) continue; n++;
    for (let i = 0; i < (key ? 5 : 3); i++) { const sprite = layer.addChild(new Sprite(stage.atlas.textures.haze)); if (key === 'charcoal') sprite.tint = '#b9b4ae'; puffs.push({ sprite, x: x + (key === 'charcoal' ? 1 : 0), y: y - (key ? 15 : 24) * size, start: i / (key ? 5 : 3) + n * 0.37, strong: key ? 1.25 : 0.72, lit: key ? 0 : (n * 0.618) % 1, home: h, ...(key && { key }) }); }
  }
});

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
function people(): void {
  map.homes.forEach((each, i) => { const many = i === 1 ? village : each.people; crowds[i]!.show(many, shareWorkers(Math.floor(many * 0.6), i === 1 ? FOCUS[focus]! : PLANS[i]!) as Workers[]); });
  carriers.show(crowds, courses, ({ counts }) => counts.find(({ key }) => key === 'haul')?.drawn ?? 0);
  const { counts } = crowds[1]!, drawn = counts.reduce((sum, each) => sum + each.drawn, 0); $('many').textContent = String(village); $('shown').textContent = drawn === village ? `All ${village} are drawn.` : `${drawn} of them are drawn.`;
  $('jobs').innerHTML = counts.map(({ key, real, drawn }) => `<tr><th scope="row">${NAMES[key]}</th><td>${real}</td><td>${drawn}</td></tr>`).join('');
}

/** A season lasts 15 days of 2 seconds, as in the rules. The land changes over its first 5 days. */
const SEASON = 30, CHANGE = 10, JUMP = 2.5, STEPS = 16; let clock = 0, from = 0, to = 0, along = 1, rate = 1 / CHANGE, painted = '';
const change = (next: number, quick: boolean): void => { if (next === to) return; from = along >= 0.5 ? to : from; to = next; along = 0; rate = 1 / (quick ? JUMP : CHANGE); };
function paintSeason(force = false): void {
  const t = Math.round(along * STEPS) / STEPS, key = `${from} ${to} ${t} ${dark}`; if (key === painted && !force) return; painted = key;
  sheet.show(from, to, t, which()); view.paint(themeBetween(from, to, t, which()), stage.sharpness);
}
const press = (id: string, on: boolean): void => $(id).setAttribute('aria-pressed', String(on));
let said = ''; const date = (): void => { const day = Math.floor((clock % SEASON) / 2) + 1, text = `Year ${Math.floor(clock / SEASON / 4) + 1} · ${SEASONS[to]} · day ${day}`; if (text === said) return; said = text; $('date').textContent = text; SEASONS.forEach((name, i) => press(name, i === to)); };

const ZOOMS = { Strategic: 0.5, Regional: 0.9, Close: 1.45, Nearest: 2.6 } as const, spot = (i: number) => centre(map.homes[i]!.cell); let here = 1;
const go = (zoom: number, x = spot(here).x, y = spot(here).y + 6): void => { camera.stopZoom(); camera.zoomTo(zoom); camera.lookAt(x, y); };
stage.app.stage.addChild(view.root); const fit = (): void => camera.resize(stage.app.screen.width, stage.app.screen.height);
camera.smooth = !calm; fit(); go(innerWidth < 700 ? 1.45 : 1.9); view.showLevel(camera.level); camera.onLevelChange((level) => view.showLevel(level)); stage.app.renderer.on('resize', fit);

// The pictures below the map. They come from the same drawings.
const SCALE = 6;
function scene(canvas: HTMLCanvasElement, wide: number, high: number, season: number, colour: string, draw: (put: Put) => void): void {
  canvas.width = wide * SCALE; canvas.height = high * SCALE; const c = canvas.getContext('2d')!; c.fillStyle = colour; c.fillRect(0, 0, canvas.width, canvas.height); const theme = THEMES[which()];
  const sprite: Put['sprite'] = (name, x, y, size = 1, of = season, lean = 0) => { const { frame, defaultAnchor: a } = stage.atlas.textures[name], k = (size / ATLAS_SCALE) * SCALE; c.save(); c.translate(x * SCALE, y * SCALE); c.rotate(lean); c.scale(k, k); c.drawImage(sheet.of(of, which()), frame.x, frame.y, frame.width, frame.height, -a!.x * frame.width, -a!.y * frame.height, frame.width, frame.height); c.restore(); };
  const thing: Put['thing'] = (name, x, y, turn = 0, size = 1) => { c.save(); c.setTransform(SCALE * size, 0, 0, SCALE * size, x * SCALE, y * SCALE); c.rotate(turn); drawThing(c, name, theme); c.restore(); };
  draw({ sprite, thing, water: () => { c.setTransform(SCALE, 0, 0, SCALE, 0, 0); c.fillStyle = theme.water; c.beginPath(); c.moveTo(wide * 0.63, 0); c.quadraticCurveTo(wide * 0.52, high / 2, wide * 0.66, high); c.lineTo(wide, high); c.lineTo(wide, 0); c.fill(); c.setTransform(1, 0, 0, 1, 0, 0); } });
}
interface Put { sprite(name: SpriteName, x: number, y: number, size?: number, season?: number, lean?: number): void; thing(name: Thing, x: number, y: number, turn?: number, size?: number): void; water(): void }
/** What stands beside somebody at work. */
const BESIDE: Record<string, readonly (readonly [SpriteName, number, number, number])[]> = {
  berries: [['berryBush', 33, 26, 1]], wood: [['leafyA', 35, 28, 1], ['firA', 46, 23, 0.9]], game: [['leafyC', 44, 22, 1], ['firB', 12, 17, 0.8]], stone: [['hillA', 40, 25, 0.8]], grain: [['field', 30, 29, 0.9]], wild_grain: [['grass', 30, 30, 1.3], ['grass', 36, 27, 1.3], ['grass', 34, 34, 1.3]],
  fish: [], clay: [], reeds: [['reeds', 36, 27, 0.9]], flint_tools: [['knappersHut', 36, 18, 0.7]], baskets: [['weaverHut', 36, 18, 0.66]], smoked_food: [['smokehouse', 38, 19, 0.7]], hide_clothing: [['tannery', 38, 18, 0.66]], charcoal: [['charcoalKiln', 38, 19, 0.7]],
};
function cards(): void {
  const plain = THEMES[which()].plains, walker = (put: Put, look: number, x: number, y: number): void => put.sprite(personAt(look, 1.1), x, y, 1, 1);
  for (const canvas of document.querySelectorAll<HTMLCanvasElement>('canvas[data-job]')) {
    const key = canvas.dataset.job!, way = WAYS[key], season = 1;
    scene(canvas, 88, 50, season, plain, (real) => { const put: Put = { ...real, sprite: (n, x, y, ...more) => real.sprite(n, x, y + 6, ...more), thing: (n, x, y, ...more) => real.thing(n, x, y + 6, ...more) };
      if (key === 'learn') { put.sprite(personAt(2, undefined), 44, 20); for (const [look, x, y] of [[4, 32, 24], [1, 38, 30], [8, 50, 30], [7, 56, 24]] as const) put.sprite(personAt(look, undefined), x, y); return; }
      if (key === 'haul') { walker(put, 1, 16, 26); put.thing('bundle', 11.8, 23, -0.16); walker(put, 3, 38, 26); put.thing('logs', 38, 19.2, -0.12); put.sprite('cart', 62, 26, 1); walker(put, 6, 79, 25); return; }
      if (key === 'fish' || key === 'clay') put.water(); for (const [name, x, y, size] of BESIDE[key]!) put.sprite(name, x, y, size);
      const right = key === 'fish' || key === 'clay', x = right ? 45 : 23, y = 28; put.sprite(personAt(1, undefined), x, y, 1, 1, way!.act === 'bend' ? 0.2 : 0); if (way!.tool) put.thing(way!.tool, x + 4.4, y - 0.5, way!.act === 'swing' ? 0.7 : way!.act === 'bend' ? 1 : 0.25);
      const w = right ? 18 : 70; walker(put, 3, w, 28); const load = way!.load!, [a, b, r] = load === 'logs' ? [0, -6.4, -0.12] : load === 'game' ? [0, -5.6, 0] : load === 'fish' ? [3, 0.4, 0] : load === 'berries' || load === 'clay' || load === 'stone' ? [4.4, 0.4, 0] : [-4.2, -2.4, -0.16]; put.thing(load, w + a, 28 + b, r);
    });
  }
  for (const canvas of document.querySelectorAll<HTMLCanvasElement>('canvas[data-climate]')) {
    const climate = canvas.dataset.climate as Climate, season = Number(canvas.dataset.season), own = climate === 'mild' ? season : climate === 'cold' ? (season === 3 ? 3 : season) : 1;
    scene(canvas, 96, 56, own, groundIn(climate, season, which()), (put) => {
      for (const [x, y] of [[10, 44], [26, 50], [60, 49], [84, 46], [46, 14]] as const) put.sprite('grass', x, y, 1, climate === 'warm' && (season === 1 || season === 2) ? 2 : own);
      const trees: readonly SpriteName[] = climate === 'cold' ? ['snowFir', 'snowFir', 'snowFir'] : climate === 'tropical' ? ['palm', 'leafyC', 'palm'] : ['leafyA', 'firA', 'leafyC']; put.sprite(trees[0]!, 16, 31, 1); put.sprite(trees[1]!, 32, 25, 1); put.sprite(trees[2]!, 82, 28, 1); put.sprite('hut', 58, 30, 0.72); put.sprite('berryBush', 36, 43, 0.8);
    });
  }
}
const repaint = (): void => { const name = which(); document.documentElement.dataset.theme = name; sheet.of(1, name); things.paint(THEMES[name]); stage.app.renderer.background.color = THEMES[name].fog; paintSeason(true); cards(); press('dark', dark); };
people(); repaint(); stage.onPaint(repaint);

const click = (id: string, act: () => void): void => { $(id).onclick = act; };
click('dark', () => { dark = !dark; repaint(); }); click('pause', () => { paused = !paused; press('pause', paused); }); click('fast', () => { pace = pace === 1 ? 3 : 1; press('fast', pace === 3); });
click('wheel', () => { carriers.wheel = !carriers.wheel; press('wheel', carriers.wheel); });
SEASONS.forEach((name, i) => click(name, () => { clock = Math.floor(clock / SEASON / 4) * SEASON * 4 + i * SEASON; change(i, true); date(); }));
for (const b of document.querySelectorAll<HTMLElement>('[data-view]')) b.onclick = () => go(ZOOMS[b.dataset.view as keyof typeof ZOOMS]);
for (const b of document.querySelectorAll<HTMLElement>('[data-home]')) b.onclick = () => { here = Number(b.dataset.home); go(Math.max(camera.zoom, 1.45)); };
for (const b of document.querySelectorAll<HTMLElement>('[data-focus]')) b.onclick = () => { focus = b.dataset.focus!; for (const each of document.querySelectorAll('[data-focus]')) each.setAttribute('aria-pressed', String(each === b)); people(); };
$<HTMLInputElement>('people').oninput = (e) => { village = Number((e.target as HTMLInputElement).value); people(); };

const move = connectCameraInput(document.getElementById('map')!, camera);
const draw = (real: number): void => {
  move(real); const seconds = paused ? 0 : real * pace; time += seconds; clock += seconds; if (!calm && !paused) view.animate(seconds);
  const season = Math.floor(clock / SEASON) % 4; if (season !== to) change(season, false);
  if (along < 1) { along = Math.min(1, along + (rate === 1 / JUMP ? real : seconds) * rate); paintSeason(); } date();
  const close = camera.level === 'Close'; for (const crowd of crowds) crowd.animate(time, seconds, calm, close); carriers.animate(time, calm, camera.level !== 'Strategic');
  for (const { sprite, x, y, start, strong, lit, key, home: h } of puffs) {
    const lights = LIT[from]! + (LIT[to]! - LIT[from]!) * along, burns = key ? crowds[h]!.counts.some((each) => each.key === key) : lit < lights; sprite.visible = close && burns; if (!sprite.visible) continue;
    // How smoke rises is from mockup 0.2.
    const age = ((calm ? 0 : time) * 0.3 + start) % 1; sprite.position.set(x + age * 7 * strong, y - age * 24 * strong); sprite.scale.set(((2.4 + age * 6.5) * strong) / 10 / ATLAS_SCALE); sprite.alpha = 0.85 * (1 - age);
  }
  view.follow(camera);
};
stage.app.ticker.add((t) => draw(Math.min(0.05, t.elapsedMS / 1000)));
Object.assign(globalThis, { ready: true, go, goHome: (i: number, zoom: number) => { here = i; go(zoom); }, skip: (s: number) => { for (let i = 0; i < s * 10; i++) draw(0.1); }, state: () => ({ counts: crowds.map(({ counts }) => counts), carriers: carriers.count, lost: [...lost], season: to, along, places: crowds.map((crowd) => crowd.places), climates: CLIMATES.length, wet: crowds.flatMap(({ around, places }) => places.filter(({ x, y }) => around.river({ x: x - around.middle.x, y: y - around.middle.y }) < 6)) }), changeTakes: () => { const t = performance.now(); paintSeason(true); return performance.now() - t; } });
