// Lets PixiJS run on pages that do not allow code built from text.
import 'pixi.js/unsafe-eval';
// The mockup of the five Stone era workshops: the game's own map and drawings, with a village placed by hand.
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

const HOME = { col: 5, row: 6 }, SHOPS = [
  ['knappersHut', "Knapper's hut"], ['weaverHut', 'Weaver hut'], ['tannery', 'Tannery'], ['smokehouse', 'Smokehouse'], ['charcoalKiln', 'Charcoal kiln'],
] as const;
const THINGS: [SpriteName, number, number, number][] = [
  ['hut', -13, -34, 0.48], ['hut', 13, -34, 0.48],
  ['knappersHut', -29, -17, 0.54], ['storehouse', 0, -20, 0.8], ['weaverHut', 28, -17, 0.54],
  ['tannery', -29, 17, 0.54], ['charcoalKiln', 27, 17, 0.54],
  ['hut', -18, 33, 0.48], ['smokehouse', 0, 36, 0.54], ['hut', 21, 32, 0.48],
];
const PEOPLE: [number, number, number][] = [[0, -11, 12], [2, 11, 11], [4, -14, -5], [6, 15, -4], [1, -10, 24], [5, 12, 23], [3, 3, 17]];
const SMOKE: [number, number][] = [[0, 16], [27, 9]];

const stage = await Stage.open(document.getElementById('map')!), map = campMap();
map.homes = []; map.campToCome = HOME; delete map.smoke; map.places = [];
const { x, y } = centre(HOME), view = new MapView(map, stage.atlas, stage.theme, stage.sharpness), camera = new Camera(view.bounds);
const place = new Container({ sortableChildren: true }), sprite = (name: SpriteName, at: number, down: number, size = 1): Sprite => { const s = new Sprite({ texture: stage.atlas.textures[name], x: x + at, y: y + down, zIndex: down }); s.scale.set(size / ATLAS_SCALE); return place.addChild(s); };
for (const [name, at, down, size] of THINGS) sprite(name, at, down, size).zIndex = down + 10 * size;
const glow = sprite('fireGlow', 0, 6, 0.7); glow.zIndex = -99; sprite('firewood', 0, 2, 0.8); const flame = sprite('flame', 0, 6, 0.8);
for (const [look, at, down] of PEOPLE) sprite(personAt(look, undefined), at, down, 0.55).zIndex = down + 4;
const puffs = SMOKE.flatMap(([at, top]) => [0, 1, 2].map((i) => { const s = sprite('haze', 0, 0); s.zIndex = 999; return { s, at, top, start: i / 3 }; }));
(view.root.children[0] as Container).addChildAt(place, 5); stage.app.stage.addChild(view.root);
const fit = (): void => { camera.resize(stage.app.screen.width, stage.app.screen.height); }, VIEWS = { Regional: 0.9, Close: 1.45, Nearest: 2.6 } as const;
const go = (zoom: number): void => { camera.stopZoom(); camera.zoomTo(zoom); camera.lookAt(x, y - 2); };
camera.smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches; fit(); go(innerWidth < 700 ? 2.4 : 2.6); view.showLevel(camera.level); camera.onLevelChange((level) => view.showLevel(level)); stage.app.renderer.on('resize', fit);

// The names over the map and the cards below it belong to this page, not to the game.
const names = document.getElementById('names')!, tags = SHOPS.map(([name, title]) => { const tag = document.createElement('span'); tag.textContent = title; names.append(tag); const [, at, down] = THINGS.find(([n]) => n === name)!; return { tag, at, down }; });
let dark = currentThemeName() === 'dark';
const cards = (): void => { for (const [name] of SHOPS) {
  const canvas = document.querySelector<HTMLCanvasElement>(`canvas[data-shop="${name}"]`)!, c = canvas.getContext('2d')!; canvas.width = 720; canvas.height = 520; const theme = THEMES[dark ? 'dark' : 'light'];
  c.fillStyle = theme.plains; c.fillRect(0, 0, 720, 520); const [left, top, right, bottom] = SPRITES[name].box, zoom = 7.4; c.setTransform(zoom, 0, 0, zoom, 360 - ((left + right) / 2) * zoom, 262 - ((top + bottom) / 2) * zoom); SPRITES[name].draw(new Pen(c, theme));
} };
const paint = (): void => { const theme = THEMES[dark ? 'dark' : 'light']; document.documentElement.dataset.theme = dark ? 'dark' : 'light'; stage.atlas.paint(theme); view.paint(theme, stage.sharpness); stage.app.renderer.background.color = theme.fog; cards(); document.getElementById('dark')!.setAttribute('aria-pressed', String(dark)); };
paint(); stage.onPaint(paint);
document.getElementById('dark')!.onclick = () => { dark = !dark; paint(); };
document.getElementById('named')!.onclick = (e) => { names.hidden = !names.hidden; (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(!names.hidden)); };
for (const button of document.querySelectorAll<HTMLElement>('[data-view]')) button.onclick = () => go(VIEWS[button.dataset.view as keyof typeof VIEWS]);

const move = connectCameraInput(document.getElementById('map')!, camera); let time = 0;
const draw = (seconds: number): void => {
  move(seconds); if (camera.smooth) { time += seconds; view.animate(seconds); }
  const flicker = 1 + Math.sin(time * 9) * 0.12; glow.scale.set((flicker * 0.7) / ATLAS_SCALE); flame.scale.y = (0.8 * (5 + 8 * flicker)) / 13 / ATLAS_SCALE;
  for (const { s, at, top, start } of puffs) { const age = (time * 0.4 + start) % 1; s.position.set(x + at + age * 6, y + top - age * 22); s.scale.set((1.5 + age * 4) / 10 / ATLAS_SCALE); s.alpha = 0.5 * (1 - age); }
  view.follow(camera);
  for (const { tag, at, down } of tags) { const p = camera.toScreen(x + at, y + down + 9.5); tag.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,0)`; tag.hidden = camera.zoom < 1.3; }
};
stage.app.ticker.add((t) => draw(Math.min(0.05, t.elapsedMS / 1000)));
Object.assign(globalThis, { ready: true, go });
