// Run by compare.mjs. Draws the valley of the approved mockup twice: with the mockup's own code for roads, and with the game's.
import { Application, Container, Graphics } from 'pixi.js';
import { Camera } from '../../../../game/apps/client/src/render/camera.ts';
import { MapView } from '../../../../game/apps/client/src/render/map-view.ts';
import type { MapHome, RoadLink } from '../../../../game/apps/client/src/render/sample-map.ts';
import { campMap } from '../../../../game/apps/client/src/render/sample-map.ts';
import { createAtlas } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import { THEMES } from '../../../../game/apps/client/src/theme.ts';
import { drawRoad } from '../mockup/draw-road.ts';
import { wayOf } from '../mockup/ways.ts';

const at = (col: number, row: number) => ({ col, row }), WAYS = [[at(5, 6), at(4, 5), at(4, 4)], [at(5, 6), at(6, 6), at(7, 6), at(8, 6)], [at(4, 4), at(5, 3), at(6, 3), at(7, 3)]];
const home = (id: number, name: string, col: number, row: number, people: number, buildings: string[]): MapHome => ({ id, name, civ: 0, tier: 'camp', people, cell: at(col, row), regions: 1, first: id === 0, buildings });
function valley() {
  const map = campMap(); delete map.smoke; map.places = [];
  map.homes = [home(0, 'Ashvale', 5, 6, 34, ['house', 'house', 'storehouse', 'house', 'knappers_hut', 'house']), home(1, 'Oakridge', 4, 4, 18, ['house', 'house', 'storehouse']), home(2, 'Stonegate', 7, 3, 14, ['house']), home(3, 'Riverbend', 8, 6, 16, ['house', 'house'])];
  for (const r of map.regions) r.fog = 'clear'; return map;
}
/** How much of each road is laid and paved, as a share of its whole length. */
const STATES = { done: [[1, 1], [1, 0], [1, 0]], halfway: [[1, 0.45], [0.55, 0], [1, 0]] } as const;
async function look(what: keyof typeof STATES, zoom: number, dark: boolean) {
  const theme = THEMES[dark ? 'dark' : 'light'], app = new Application(); await app.init({ preference: 'webgl', width: 1000, height: 640, background: theme.fog, antialias: true, preserveDrawingBuffer: true }); app.ticker.stop();
  const atlas = createAtlas(theme), camera = new Camera({ left: 0, top: 0, right: 1e5, bottom: 1e5 }); camera.resize(1000, 640); camera.zoomTo(zoom); camera.lookAt(620, 420);
  const draw = (view: MapView) => { app.stage.removeChildren(); app.stage.addChild(view.root); view.showLevel(camera.level); view.follow(camera); app.render(); const c = new OffscreenCanvas(1000, 640).getContext('2d', { willReadFrequently: true })!; c.drawImage(app.canvas, 0, 0); return { data: c.getImageData(0, 0, 1000, 640).data, url: app.canvas.toDataURL() }; };
  const ways = WAYS.map((cells) => wayOf(cells, valley()));
  Object.assign(globalThis, { ROAD_ROOM: ways.flatMap((w) => w.points.map(({ x, y }) => ({ x, y, wide: 12 }))) });
  const old = new MapView(valley(), atlas, theme, 1), under = new Container(), seen = camera.level === 'Strategic' ? 'far' : camera.level === 'Close' ? 'close' : 'near'; (old.root.children[0] as Container).addChildAt(under, 1);
  const without = (() => { const v = draw(old); return v.data; })();
  ways.forEach((w, i) => { const [laid, paved] = STATES[what][i]!; drawRoad(under.addChild(new Graphics()), w, { laid: laid * w.length, paved: paved * w.length, planned: laid < 1, paving: paved > 0 && paved < 1 }, theme, seen, zoom); });
  const mockup = draw(old); Object.assign(globalThis, { ROAD_ROOM: [] });
  // The game's mid-size steps: a share of the whole road becomes a share of each region's piece.
  const map = valley(); map.roadLinks = WAYS.flatMap((cells, i) => cells.slice(1).map((to, k): RoadLink => { const n = cells.length - 1, [laid, paved] = STATES[what][i]!, part = (s: number) => Math.min(1, Math.max(0, s * n - k)); return { id: i * 10 + k, from: cells[k]!, to, ...(laid < 1 && { done: part(laid) }), ...(paved > 0 && { paved: paved < 1 ? Math.max(1e-9, part(paved)) : 1 }) }; }));
  const game = draw(new MapView(map, atlas, theme, 1)); let roads = 0, apart = 0, most = 0;
  for (let i = 0; i < game.data.length; i += 4) { const d = (a: Uint8ClampedArray, b: Uint8ClampedArray) => Math.max(...[0, 1, 2].map((k) => Math.abs(a[i + k]! - b[i + k]!))); if (d(mockup.data, without) > 0) roads++; const e = d(mockup.data, game.data); if (e > 0) apart++; most = Math.max(most, e); }
  app.destroy(); return { roads, apart, most, mockup: mockup.url, game: game.url };
}
Object.assign(globalThis, { look });
