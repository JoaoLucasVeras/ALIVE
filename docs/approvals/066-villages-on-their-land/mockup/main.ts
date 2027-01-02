// Lets PixiJS run on pages that do not allow code built from text.
import 'pixi.js/unsafe-eval';
// The mockup of land left empty by a famine: the game's own map, and a village on two regions that lost half its people.
import type { Container } from 'pixi.js';
import { idToCell } from '../../../../game/packages/hex/src/index.ts';
import { connectCameraInput } from '../../../../game/apps/client/src/render/camera-input.ts';
import { Camera } from '../../../../game/apps/client/src/render/camera.ts';
import { goesOnAfter } from '../../../../game/apps/client/src/render/building-order.ts';
import { centre } from '../../../../game/apps/client/src/render/map-units.ts';
import { MapView } from '../../../../game/apps/client/src/render/map-view.ts';
import type { MapHome, SampleMap } from '../../../../game/apps/client/src/render/sample-map.ts';
import { layoutOf } from '../../../../game/apps/client/src/render/settlement-layout.ts';
import type { SpriteName } from '../../../../game/apps/client/src/render/sprites/catalogue.ts';
import { ATLAS_SCALE } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import { Stage } from '../../../../game/apps/client/src/render/stage.ts';
import { withStreets } from '../../../../game/apps/client/src/render/streets.ts';
import { wholeLand } from '../../../../game/apps/client/src/render/whole-land.ts';
import type { ThemeName } from '../../../../game/apps/client/src/theme.ts';
import { currentThemeName, shareWithStyles, THEMES } from '../../../../game/apps/client/src/theme.ts';
import { Overgrown } from './land.ts';
import { NOW } from './state.ts';
import { BUILT, JOBS } from './village.ts';

const land = wholeLand(13, { size: 'small' }), [first, second] = [774, 720].map((id) => idToCell(land.size, id)) as [MapHome['cell'], MapHome['cell']];
type When = 'before' | 'empty' | 'back';
const PEOPLE: Record<When, number> = { before: 185, empty: 84, back: 131 };
const at = (when: When): MapHome => ({
  ...{ id: 0, name: 'Ashvale', civ: 0, tier: 'village', people: PEOPLE[when], cell: first, regions: 2, first: true, buildings: BUILT },
  more: [{ cell: second, after: goesOnAfter(BUILT, 0) }], ...(when === 'empty' && { empty: 1 }),
  jobs: JOBS.map((job) => ({ ...job, workers: Math.max(1, Math.round((job.workers * PEOPLE[when]) / PEOPLE.before)) })),
});
const homes = { before: at('before'), empty: at('empty'), back: at('back') };
for (const id of [774, 720]) land.regions[id]!.owner = 0;
const mapAt = (when: When): SampleMap => ({ ...land, bands: true, homes: [homes[when]], roadLinks: links }), links = withStreets(land.size, [], [homes.before]), maps = { before: mapAt('before'), empty: mapAt('empty'), back: mapAt('back') };

const $ = (id: string): HTMLElement => document.getElementById(id)!, all = (what: string) => document.querySelectorAll<HTMLElement>(what), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = await Stage.open($('map')), view = new MapView(maps.before, stage.atlas, stage.theme, stage.sharpness), camera = new Camera(view.bounds), world = view.root.children[0] as Container;
const wild = new Overgrown(homes.before, maps.before, stage.atlas); world.addChildAt(wild.root, 3);
const [a, b] = [centre(first), centre(second)], middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
let when: When = 'empty', dark = currentThemeName() === 'dark', winter = false;
const which = (): ThemeName => (dark ? 'dark' : 'light');

const press = (): void => { for (const [key, now] of [['when', when], ['look', String(NOW.look)], ['season', winter ? 'winter' : 'summer']] as const) for (const button of all(`[data-${key}]`)) button.setAttribute('aria-pressed', String(button.dataset[key] === now)); $('dark').setAttribute('aria-pressed', String(dark)); };
function show(next: When, atOnce = calm): void { when = next; view.update(maps[when]); wild.show(when === 'empty', NOW.look); if (atOnce) { view.keepUp(); wild.animate(99); } press(); }
function look(next: 1 | 2): void { NOW.look = next; const now = when; show('before', true); show(now, true); }

const ZOOMS = { far: 0.5, middle: 0.9, near: 1.7, nearest: 2.7 } as const, go = (zoom: number, { x, y } = middle): void => { camera.stopZoom(); camera.zoomTo(zoom); camera.lookAt(x, y); };
stage.app.stage.addChild(view.root); const fit = (): void => camera.resize(stage.app.screen.width, stage.app.screen.height); camera.smooth = !calm; fit(); go(innerWidth < 700 ? 1.25 : 1.7); view.showLevel(camera.level); camera.onLevelChange((l) => view.showLevel(l)); stage.app.renderer.on('resize', fit);

/** One house, as people live in it and in both looks. */
function cards(): void {
  const t = THEMES[which()];
  for (const canvas of document.querySelectorAll<HTMLCanvasElement>('canvas[data-of]')) {
    const S = 8, pen = canvas.getContext('2d')!; canvas.width = 76 * S; canvas.height = 54 * S; pen.fillStyle = t.plains; pen.fillRect(0, 0, canvas.width, canvas.height);
    const things: [SpriteName, number, number, number][] = { lived: [['hut', 38, 34, 0.95]], left: [['weeds', 11, 30, 0.9], ['hutLeft', 38, 34, 0.95], ['flowers', 65, 46, 0.9]], ruin: [['weeds', 11, 26, 0.9], ['leafyA', 64, 22, 0.55], ['hutRuin', 38, 34, 0.95], ['flowers', 66, 47, 0.9]] }[canvas.dataset.of!] as never;
    for (const [name, x, y, size] of things) { const { frame, defaultAnchor: o } = stage.atlas.textures[name], k = (size / ATLAS_SCALE) * S; pen.setTransform(k, 0, 0, k, x * S, y * S); pen.drawImage(stage.atlas.picture, frame.x, frame.y, frame.width, frame.height, -o!.x * frame.width, -o!.y * frame.height, frame.width, frame.height); pen.setTransform(1, 0, 0, 1, 0, 0); }
  }
}
const day = (): number => (winter ? 53 : 23), repaint = (): void => { const name = which(); document.documentElement.dataset.theme = name; shareWithStyles(THEMES[name]); stage.atlas.paint(THEMES[name]); stage.app.renderer.background.color = THEMES[name].fog; view.paint(THEMES[name], stage.sharpness); view.showDay(day()); cards(); press(); };
view.keepUp(); repaint(); show('empty', true); stage.onPaint(repaint);
for (const button of all('[data-when]')) button.onclick = () => show(button.dataset.when as When);
for (const button of all('[data-look]')) button.onclick = () => look(Number(button.dataset.look) as 1 | 2);
for (const button of all('[data-season]')) button.onclick = () => { winter = button.dataset.season === 'winter'; view.showDay(day()); press(); };
for (const button of all('[data-zoom]')) button.onclick = () => go(ZOOMS[button.dataset.zoom as keyof typeof ZOOMS]);
$('dark').onclick = () => { dark = !dark; repaint(); };

const move = connectCameraInput($('map'), camera), draw = (real: number): void => { move(real); if (!calm) { view.animate(real); wild.animate(real); } view.follow(camera); wild.root.alpha = Math.min(1, Math.max(0, (camera.zoom - 0.27) / 0.07)); };
stage.app.ticker.add((t) => draw(Math.min(0.05, t.elapsedMS / 1000)));
const drawn = layoutOf(homes.before, maps.before);
Object.assign(globalThis, { ready: true, go, choose: (w: When, l: 1 | 2) => { look(l); show(w, true); }, play: show, skip: (s: number) => { for (let i = 0; i < s * 10; i++) draw(0.1); }, state: () => ({ when, look: NOW.look, busy: view.busy, huts: drawn.buildings.filter(({ name }) => name === 'hut').length, inSecond: drawn.buildings.filter(({ name, on }) => name === 'hut' && on === 1).length, plants: wild.root.children.length, fields: drawn.fields.map(({ on }) => on).join('') }) });
