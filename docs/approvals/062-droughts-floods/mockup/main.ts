// Lets PixiJS run on pages that do not allow code built from text.
import 'pixi.js/unsafe-eval';
// The mockup of a drought and a flood: the game's own map and camp, with new ground, plants and water for a hard year.
import type { Container } from 'pixi.js';
import { Sprite } from 'pixi.js';
import { cellToId } from '../../../../game/packages/hex/src/index.ts';
import { ADVISOR_COLOURS } from '../../../../game/apps/client/src/panels/advisor-colours.ts';
import { connectCameraInput } from '../../../../game/apps/client/src/render/camera-input.ts';
import { Camera } from '../../../../game/apps/client/src/render/camera.ts';
import { centre } from '../../../../game/apps/client/src/render/map-units.ts';
import { MapView } from '../../../../game/apps/client/src/render/map-view.ts';
import { keepRivers } from '../../../../game/apps/client/src/render/rivers.ts';
import type { MapHome, SampleMap } from '../../../../game/apps/client/src/render/sample-map.ts';
import type { SpriteName } from '../../../../game/apps/client/src/render/sprites/catalogue.ts';
import { ATLAS_SCALE } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import { Stage } from '../../../../game/apps/client/src/render/stage.ts';
import { wholeLand } from '../../../../game/apps/client/src/render/whole-land.ts';
import type { ThemeName } from '../../../../game/apps/client/src/theme.ts';
import { currentThemeName, shareWithStyles, THEMES } from '../../../../game/apps/client/src/theme.ts';
import { HardLand } from './land.ts';
import { COLOURS } from './looks.ts';
import { hardName, NOW } from './state.ts';

type Kind = 'drought' | 'flood';
/** A made-up camp in a world the game makes: world 13, small. */
const land = wholeLand(13, { size: 'small' });
const start = land.regions.reduce((a, b) => { const away = ({ cell }: typeof a) => { const { x, y } = centre(cell); return Math.hypot(x - land.start.x, y - land.start.y); }; return away(b) < away(a) ? b : a; }).cell;
const jobs = ([['berries', 4], ['grain', 4], ['wood', 3], ['game', 2], ['fish', 2], ['clay', 1]] as const).map(([resource, workers]) => ({ kind: 'gather' as const, resource, workers }));
const home: MapHome = { id: 0, name: 'Ashvale', civ: 0, tier: 'camp', people: 27, cell: start, regions: 1, first: true, buildings: ['house', 'storehouse', 'house', 'farm', 'house', 'farm'], jobs };
let map: SampleMap = { ...land, bands: true, homes: [home] }; map.regions[cellToId(map.size, start)]!.owner = 0;

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T, all = (what: string) => document.querySelectorAll<HTMLElement>(what), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = await Stage.open($('map')), view = new MapView(map, stage.atlas, stage.theme, stage.sharpness), camera = new Camera(view.bounds), world = view.root.children[0] as Container, hard = new HardLand(map, home, stage.atlas);
const ground = world.children[0] as Container; ground.addChildAt(hard.under, 5); ground.addChildAt(hard.over, 8);
const middle = centre(start), inCamp: { sprite: Sprite; name: SpriteName; x: number; y: number }[] = [];

/** Days count from when it strikes. A drought lasts a season. A flood is shorter, and leaves rich soil. */
const STORY: Record<Kind, { first: number; last: number; strikes: number; at: Record<string, number> }> = { drought: { first: -8, last: 24, strikes: 75, at: { before: -7, warning: -3, worst: 9, after: 21 } }, flood: { first: -6, last: 16, strikes: 71, at: { before: -6, warning: -2, worst: 4, after: 12 } } };
const part = (x: number, from: number, to: number): number => Math.min(1, Math.max(0, (x - from) / (to - from))), ease = (x: number): number => x * x * (3 - 2 * x);
let kind: Kind = 'drought', day = STORY.drought.at.worst!, playing = false, dark = currentThemeName() === 'dark', time = 0, drawn = '', stands = '';
const which = (): ThemeName => (dark ? 'dark' : 'light');
const dryness = (): number => (kind === 'drought' ? 0.34 * part(day, -5, 0) + 0.66 * ease(part(day, 0, 5)) : 0) * (1 - ease(part(day, 15, 20)));
const level = (): number => (kind === 'flood' ? 0.42 * part(day, -5, 0) + 0.58 * ease(part(day, 0, 2)) : 0) * (1 - ease(part(day, 6, 9)));
const soil = (): number => (kind === 'flood' && day >= 8 ? part(day, 8, 9.5) * (1 - 0.55 * part(day, 12, 16)) : 0);

function drawLand(force = false): void {
  const [dry, wet, rich] = [dryness(), level(), soil()].map((n) => Math.round(n * 50) / 50) as [number, number, number], far = camera.level === 'Strategic', key = `${dry} ${wet} ${rich} ${far} ${dark}`;
  if (key === drawn && !force) return; drawn = key;
  // While the last water goes its soil shows already, darkest where it was.
  const wetNow = rich > 0 ? 0 : wet; hard.paint(which(), dry, wetNow, rich, far);
  Object.assign(NOW, { dry: dry < 0.1 ? 0 : dry, inDryLand: (x: number, y: number) => hard.isDryLand(x, y), isUnder: (x: number, y: number) => hard.isUnder(x, y), rich: rich > 0 });
  const next = `${Math.round(dry * 8)} ${Math.round(wetNow * 5)} ${rich > 0}`; if (next === stands && !force) return; stands = next;
  const old = map, touched = new Set([...hard.dryIn, ...hard.wetIn].map(({ cell }) => cellToId(map.size, cell)));
  map = { ...old, regions: old.regions.map((region, id) => (touched.has(id) ? { ...region, hard: next } : region)) }; keepRivers(old, map); view.update(map);
  for (const { sprite, name, x, y } of inCamp) sprite.texture = stage.atlas.textures[hardName(name, x, y)];
}
/** The fields, trees and bushes of the camp, which the game draws apart from what grows wild. */
const GROWS = ['field', 'berryBush', 'leafyA', 'leafyB', 'leafyC', 'firA', 'firB'] as const;
function findPlants(from: Container): void { for (const child of from.children) { const name = child instanceof Sprite && GROWS.find((each) => child.texture === stage.atlas.textures[each]); if (name) inCamp.push({ sprite: child as Sprite, name, x: middle.x + child.x, y: middle.y + child.y }); findPlants(child as Container); } }

const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'], dateOf = (d: number): string => { const n = Math.floor(STORY[kind].strikes + d); return `${SEASONS[Math.floor(n / 15) % 4]} ${(n % 15) + 1}`; };
interface News { from: number; level: 'note' | 'warning'; text: string }
const SAYS: Record<Kind, News[]> = {
  drought: [{ from: 15, level: 'note', text: 'It rains again. The land gives as much food as before.' }, { from: 0, level: 'warning', text: 'The drought is here. The land around us gives half as much food until autumn.' }, { from: -5, level: 'warning', text: 'It has not rained for weeks. In about 5 days the land around us dries out, so we gather more food now.' }],
  flood: [{ from: 9, level: 'note', text: 'The water is gone. It left rich soil, so our farms grow more.' }, { from: 0, level: 'warning', text: 'The river has flooded the land beside it. We find half as much food there until the water goes.' }, { from: -5, level: 'warning', text: 'The river is rising. In about 5 days it floods the land beside it, so we gather more food now.' }],
};
let told = ''; function say(): void {
  const news = SAYS[kind].filter(({ from }) => day >= from), phase = (['after', 'worst', 'warning', 'before'] as const).find((p) => day >= { after: kind === 'drought' ? 15 : 9, worst: 0, warning: -5, before: -99 }[p])!, key = `${kind} ${dateOf(day)} ${phase} ${playing} ${dark}`;
  if (key === told) return; told = key; $('date').textContent = dateOf(day).replace(/ (\d+)$/, ' · day $1');
  $('feed').innerHTML = news.map(({ from, level, text }) => `<div class="msg ${level === 'note' ? 'plain' : 'warning'}"><span class="av" style="background:${ADVISOR_COLOURS.Steward}" aria-hidden="true">S</span><span class="text"><span class="who"><b>Steward</b>${level === 'note' ? '' : '<em>Warning</em>'}<small>${dateOf(from)}</small></span><span>${text}</span></span></div>`).join('') || '<div class="note">No news yet.</div>';
  for (const b of all('[data-kind]')) b.setAttribute('aria-pressed', String(b.dataset.kind === kind)); for (const b of all('[data-at]')) b.setAttribute('aria-pressed', String(b.dataset.at === phase)); $('play').textContent = playing ? 'Pause' : 'Play it through'; $('dark').setAttribute('aria-pressed', String(dark));
  $<HTMLInputElement>('day').setAttribute('aria-valuetext', dateOf(day));
}
const set = (next: number): void => { const { first, last } = STORY[kind]; day = Math.min(last, Math.max(first, next)); Object.assign($<HTMLInputElement>('day'), { min: String(first), max: String(last), value: String(day) }); drawLand(); view.showDay(STORY[kind].strikes + day); say(); };

const ZOOMS = { far: 0.5, middle: 0.9, near: 1.45, nearest: 2.3 } as const, go = (zoom: number, x = middle.x, y = middle.y + 10): void => { camera.stopZoom(); camera.zoomTo(zoom); camera.lookAt(x, y); };
stage.app.stage.addChild(view.root); const fit = (): void => camera.resize(stage.app.screen.width, stage.app.screen.height); camera.smooth = !calm; fit(); go(innerWidth < 700 ? 1.1 : 1.45); view.showLevel(camera.level); camera.onLevelChange((l) => { view.showLevel(l); drawLand(); }); stage.app.renderer.on('resize', fit);

/** The same plants in an ordinary year and in a hard one. */
const ROWS: readonly (readonly [string, readonly [SpriteName, number, number, number][]])[] = [['trees', [['leafyA', 18, 30, 1.1], ['leafyC', 44, 32, 1.1], ['firA', 68, 31, 1]]], ['berries', [['berryBush', 28, 29, 1.3], ['berryBush', 58, 32, 1.15]]], ['field', [['field', 43, 24, 1.25]]], ['reeds', [['reeds', 24, 32, 1.3], ['reeds', 43, 30, 1.3], ['reeds', 62, 33, 1.3]]]];
function cards(): void {
  const c = COLOURS[which()], t = THEMES[which()];
  for (const canvas of document.querySelectorAll<HTMLCanvasElement>('canvas[data-of]')) {
    const [what, how] = canvas.dataset.of!.split(' ') as [string, string], S = 6, pen = canvas.getContext('2d')!; canvas.width = 86 * S; canvas.height = 46 * S; pen.fillStyle = how === 'dry' ? c.dust : how === 'wet' ? c.flood : t.plains; pen.fillRect(0, 0, canvas.width, canvas.height);
    for (const [name, x, y, size] of ROWS.find(([row]) => row === what)![1]) { const { frame, defaultAnchor: a } = stage.atlas.textures[(how === 'usual' ? name : `${how}:${name}`) as SpriteName], k = (size / ATLAS_SCALE) * S; pen.setTransform(k, 0, 0, k, x * S, y * S); pen.drawImage(stage.atlas.picture, frame.x, frame.y, frame.width, frame.height, -a!.x * frame.width, -a!.y * frame.height, frame.width, frame.height); pen.setTransform(1, 0, 0, 1, 0, 0); }
  }
}
const repaint = (): void => { const name = which(); document.documentElement.dataset.theme = name; shareWithStyles(THEMES[name]); stage.atlas.paint(THEMES[name]); stage.app.renderer.background.color = THEMES[name].fog; view.paint(THEMES[name], stage.sharpness); drawLand(true); cards(); say(); };
view.keepUp(); findPlants(world); repaint(); set(day); stage.onPaint(repaint);

for (const b of all('[data-kind]')) b.onclick = () => { const phase = document.querySelector<HTMLElement>('[data-at][aria-pressed=true]')?.dataset.at ?? 'worst'; kind = b.dataset.kind as Kind; set(STORY[kind].at[phase]!); };
for (const b of all('[data-at]')) b.onclick = () => { playing = false; set(STORY[kind].at[b.dataset.at!]!); };
for (const b of all('[data-zoom]')) b.onclick = () => go(ZOOMS[b.dataset.zoom as keyof typeof ZOOMS]);
$('play').onclick = () => { playing = !playing; if (playing && day >= STORY[kind].last) set(STORY[kind].first); say(); }; $('dark').onclick = () => { dark = !dark; repaint(); }; $('day').oninput = (e) => { playing = false; set(Number((e.target as HTMLInputElement).value)); };

const move = connectCameraInput($('map'), camera), draw = (real: number): void => {
  move(real); if (!calm) { view.animate(real); time += real; } if (playing) { set(day + real / 2); if (day >= STORY[kind].last) { playing = false; say(); } } else view.showDay(STORY[kind].strikes + day);
  hard.animate(time, camera.level !== 'Strategic'); view.follow(camera);
};
stage.app.ticker.add((t) => draw(Math.min(0.05, t.elapsedMS / 1000)));
Object.assign(globalThis, { ready: true, go, set, choose: (k: Kind, at: string) => { kind = k; playing = false; set(STORY[k].at[at]!); }, skip: (s: number) => { for (let i = 0; i < s * 10; i++) draw(0.1); }, state: () => ({ kind, day, busy: view.busy, plants: inCamp.length, dry: hard.dryIn.size, wet: hard.wetIn.size }) });
