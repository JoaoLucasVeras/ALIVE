// Lets PixiJS run on pages that do not allow code built from text.
import 'pixi.js/unsafe-eval';
// The mockup of buildings going up: the game's own map and drawings, with a village placed by hand that builds itself.
import { Container, Sprite } from 'pixi.js';
import { Camera } from '../../../../game/apps/client/src/render/camera.ts';
import { connectCameraInput } from '../../../../game/apps/client/src/render/camera-input.ts';
import { centre } from '../../../../game/apps/client/src/render/map-units.ts';
import { MapView } from '../../../../game/apps/client/src/render/map-view.ts';
import { campMap } from '../../../../game/apps/client/src/render/sample-map.ts';
import { ATLAS_SCALE } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import type { SpriteName } from '../../../../game/apps/client/src/render/sprites/catalogue.ts';
import { SPRITES } from '../../../../game/apps/client/src/render/sprites/catalogue.ts';
import { Pen } from '../../../../game/apps/client/src/render/sprites/pen.ts';
import { personAt } from '../../../../game/apps/client/src/render/sprites/people.ts';
import { Stage } from '../../../../game/apps/client/src/render/stage.ts';
import { currentThemeName, THEMES } from '../../../../game/apps/client/src/theme.ts';

const HOME = { col: 5, row: 6 }, SHOWN = [['hut', 'House'], ['storehouse', 'Storehouse'], ['knappersHut', "Knapper's hut"], ['weaverHut', 'Weaver hut'], ['tannery', 'Tannery'], ['smokehouse', 'Smokehouse'], ['charcoalKiln', 'Charcoal kiln'], ['field', 'Field']] as const;
type Kind = (typeof SHOWN)[number][0];
/** What is built, in order, and where. Two at a time, each by two people. */
const WORK: readonly (readonly [Kind, number, number, number])[] = [
  ['hut', -13, -34, 0.48], ['storehouse', 0, -20, 0.8], ['knappersHut', -29, -17, 0.54], ['hut', 21, 32, 0.48], ['weaverHut', 28, -17, 0.54], ['field', -21, 62, 0.46],
  ['tannery', -29, 17, 0.54], ['field', -2, 62, 0.46], ['hut', 13, -34, 0.48], ['field', 17, 62, 0.46], ['smokehouse', 0, 36, 0.54], ['charcoalKiln', 27, 17, 0.54], ['hut', -18, 33, 0.48],
];
/** Seconds on the screen at normal speed, from the first stake to the last reed. */
const TAKES: Record<Kind, number> = { hut: 7, storehouse: 10, knappersHut: 10, weaverHut: 10, tannery: 10, smokehouse: 10, charcoalKiln: 10, field: 4 };
const TEAMS = 2, REST = 6, WALK = 26, FADE = 0.45, FIRE: readonly [number, number] = [0, 12];
const stepsIn = (kind: Kind): number => (kind === 'field' ? 3 : 5);

const stage = await Stage.open(document.getElementById('map')!), map = campMap();
map.homes = []; map.campToCome = HOME; delete map.smoke; map.places = [];
const { x, y } = centre(HOME), view = new MapView(map, stage.atlas, stage.theme, stage.sharpness), camera = new Camera(view.bounds);
const place = new Container({ sortableChildren: true }), sprite = (name: SpriteName, at: number, down: number, size = 1): Sprite => { const s = new Sprite({ texture: stage.atlas.textures[name], x: x + at, y: y + down, zIndex: down }); s.scale.set(size / ATLAS_SCALE); return place.addChild(s); };
const glow = sprite('fireGlow', 0, 6, 0.7); glow.zIndex = -99; sprite('firewood', 0, 2, 0.8); const flame = sprite('flame', 0, 6, 0.8);
for (const [look, at, down] of [[0, -11, 12], [2, 11, 11]] as const) sprite(personAt(look, undefined), at, down, 0.55).zIndex = down + 4;

/** Builders walk to their building, work there, and go on to the next. One of them fetches logs. */
interface Builder { look: number; at: number; down: number; s: Sprite; log: Sprite }
interface Team { job: number; done: number; shown: Sprite | undefined; step: number; fading: [Sprite, number][]; people: Builder[] }
let next = 0, resting = 0, stood: Sprite[] = [], time = 0, paused = false, pace = 1;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const teams: Team[] = Array.from({ length: TEAMS }, (_, t) => ({ job: -1, done: 0, shown: undefined, step: 0, fading: [], people: [0, 1].map((p) => { const look = [1, 5, 3, 6][t * 2 + p]!, s = sprite(personAt(look, undefined), FIRE[0], FIRE[1], 0.55), log = sprite('log', 0, 0, 0.42); log.visible = false; return { look, at: FIRE[0] + t * 9 - 9 + p * 5, down: FIRE[1] + 5, s, log }; }) }));
const again = (): void => { for (const s of stood) s.destroy(); for (const team of teams) { for (const [s] of team.fading) s.destroy(); team.shown?.destroy(); Object.assign(team, { job: -1, done: 0, shown: undefined, step: 0, fading: [] }); } stood = []; next = resting = 0; };

/** Moves somebody towards a place and tells whether they are there. */
function walk(b: Builder, toX: number, toY: number, seconds: number): boolean {
  const away = Math.hypot(toX - b.at, toY - b.down), share = Math.min(1, (seconds * WALK) / (away || 1)); b.at += (toX - b.at) * share; b.down += (toY - b.down) * share;
  b.s.texture = stage.atlas.textures[personAt(b.look, away > 0.4 && !calm ? time * 7 + b.look : undefined)]; return away <= 0.4;
}
function work(team: Team, seconds: number): void {
  if (team.job < 0 && next < WORK.length) { team.job = next++; team.done = 0; team.step = 0; }
  const job = WORK[team.job]; let arrived = 0;
  team.people.forEach((b, p) => {
    b.log.visible = false;
    if (!job) { walk(b, (p ? 7 : -7) + (team === teams[0] ? -9 : 9), 20 + p * 3, seconds); return; }
    const [kind, at, down, size] = job, wide = kind === 'field' ? 13 : 20 * size + 3, foot = down + (kind === 'field' ? 2 : 9 * size);
    if (team.step === 0) { if (walk(b, at + (p ? wide : -wide), foot, seconds)) arrived++; return; }
    if (p === 0) { walk(b, at - wide + 1.5, foot, seconds); if (!calm) { const beat = Math.abs(Math.sin(time * 6)); b.s.texture = stage.atlas.textures[personAt(b.look, beat * 0.9)]; } return; }
    // To the logs and back, with one on the shoulder.
    const turn = (time * 0.45) % 1, to = turn < 0.5; walk(b, at + (to ? wide + 4 : wide * 0.45), foot + (to ? 5 : 3), seconds); b.log.visible = !to && kind !== 'field' && !calm;
  });
  if (job) {
    const [kind, at, down, size] = job, steps = stepsIn(kind);
    if (team.step === 0 && arrived < team.people.length) { /* still on the way */ } else {
      if (team.step > 0) team.done += seconds / TAKES[kind];
      const step = Math.min(steps, Math.floor(team.done * steps) + 1), finished = team.done >= 1;
      if (step !== team.step || finished) {
        const s = sprite(finished ? kind : (`${kind}:${step}` as SpriteName), at, down, size); s.zIndex = kind === 'field' ? -90 : down + 10 * size; s.alpha = calm ? 1 : 0;
        if (team.shown) team.fading.push([team.shown, FADE]); team.step = step; team.shown = s;
        if (finished) { stood.push(s); s.alpha = 1; team.shown = undefined; team.job = -1; team.step = 0; }
      }
    }
  }
  if (team.shown) team.shown.alpha = Math.min(1, team.shown.alpha + seconds / FADE);
  team.fading = team.fading.filter((pair) => { pair[1] -= seconds; pair[0].alpha = Math.min(1, Math.max(0, pair[1] / (FADE * 0.5))); if (pair[1] > 0) return true; pair[0].destroy(); return false; });
  for (const b of team.people) { b.s.position.set(x + b.at, y + b.down - 3); b.s.zIndex = b.down + 2; b.log.position.set(x + b.at - 3.4, y + b.down - 7.4); b.log.zIndex = b.down + 2.1; }
}

(view.root.children[0] as Container).addChildAt(place, 5); stage.app.stage.addChild(view.root);
const fit = (): void => { camera.resize(stage.app.screen.width, stage.app.screen.height); }, VIEWS = { Regional: 0.9, Close: 1.45, Nearest: 2.6 } as const;
const go = (zoom: number): void => { camera.stopZoom(); camera.zoomTo(zoom); camera.lookAt(x, y + 8); };
camera.smooth = !calm; fit(); go(innerWidth < 700 ? 2.2 : 2.6); view.showLevel(camera.level); camera.onLevelChange((level) => view.showLevel(level)); stage.app.renderer.on('resize', fit);

let dark = currentThemeName() === 'dark';
const strips = (): void => { for (const [name] of SHOWN) {
  const canvas = document.querySelector<HTMLCanvasElement>(`canvas[data-shop="${name}"]`)!, c = canvas.getContext('2d')!, theme = THEMES[dark ? 'dark' : 'light'], names = [...Array.from({ length: stepsIn(name) }, (_, i) => `${name}:${i + 1}`), name] as SpriteName[];
  // On a narrow screen in two rows, so that it stays large enough.
  const across = canvas.clientWidth < 560 ? 3 : 6, rows = Math.ceil(names.length / across), cell = 200; canvas.width = across * cell; canvas.height = rows * cell * 0.92; c.fillStyle = theme.plains; c.fillRect(0, 0, canvas.width, canvas.height);
  const [left, top, right, bottom] = SPRITES[name].box, zoom = Math.min(3, 176 / (right - left + 8), 160 / (bottom - top + 8));
  names.forEach((each, i) => { c.setTransform(zoom, 0, 0, zoom, ((i % across) + 0.5) * cell - ((left + right) / 2) * zoom, (Math.floor(i / across) + 0.5) * cell * 0.92 - ((top + bottom) / 2) * zoom); SPRITES[each].draw(new Pen(c, theme)); }); c.setTransform(1, 0, 0, 1, 0, 0);
} };
const paint = (): void => { const theme = THEMES[dark ? 'dark' : 'light']; document.documentElement.dataset.theme = dark ? 'dark' : 'light'; stage.atlas.paint(theme); view.paint(theme, stage.sharpness); stage.app.renderer.background.color = theme.fog; strips(); document.getElementById('dark')!.setAttribute('aria-pressed', String(dark)); };
paint(); stage.onPaint(paint); addEventListener('resize', strips);
const press = (id: string, act: () => boolean | void): void => { const b = document.getElementById(id)!; b.onclick = () => { const on = act(); if (on !== undefined) b.setAttribute('aria-pressed', String(on)); }; };
press('dark', () => { dark = !dark; paint(); }); press('pause', () => (paused = !paused)); press('fast', () => { pace = pace === 1 ? 2 : 1; return pace === 2; }); press('again', again);
for (const button of document.querySelectorAll<HTMLElement>('[data-view]')) button.onclick = () => go(VIEWS[button.dataset.view as keyof typeof VIEWS]);

const move = connectCameraInput(document.getElementById('map')!, camera);
const draw = (real: number): void => {
  move(real); const seconds = paused ? 0 : real * pace; time += seconds; if (camera.smooth) view.animate(real);
  for (const team of teams) work(team, seconds);
  if (next >= WORK.length && teams.every(({ job }) => job < 0)) { resting += seconds; if (resting > REST) again(); }
  const flicker = calm ? 1 : 1 + Math.sin(time * 9) * 0.12; glow.scale.set((flicker * 0.7) / ATLAS_SCALE); flame.scale.y = (0.8 * (5 + 8 * flicker)) / 13 / ATLAS_SCALE;
  view.follow(camera);
};
stage.app.ticker.add((t) => draw(Math.min(0.05, t.elapsedMS / 1000)));
Object.assign(globalThis, { ready: true, go, skip: (s: number) => { for (let i = 0; i < s * 20; i++) draw(0.05); }, state: () => ({ next, stood: stood.length }) });
