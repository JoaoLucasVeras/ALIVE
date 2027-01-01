// Run by same.mjs. A map that followed a growing people for years has to look exactly like one drawn afresh from the same world.
import { Application } from 'pixi.js';
import gameData from '@alive/data/game_data.json';
import { loadGameData } from '@alive/data';
import { startGame, step } from '@alive/sim';
import { ViewFeed } from '../../../../game/apps/client/src/session/view-feed.ts';
import { KnownMap } from '../../../../game/apps/client/src/render/known-map.ts';
import { MapView } from '../../../../game/apps/client/src/render/map-view.ts';
import { SmallMap } from '../../../../game/apps/client/src/render/small-map.ts';
import { Camera } from '../../../../game/apps/client/src/render/camera.ts';
import { createAtlas } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import { THEMES } from '../../../../game/apps/client/src/theme.ts';
import { Carriers } from '../../../../game/apps/client/src/render/carriers.ts';
import { RULES } from './growing.ts';

const data = loadGameData(gameData);
/** How many pixels differ, and by how much at most. */
function apart(a: ImageData, b: ImageData): [count: number, most: number] {
  let count = 0, most = 0;
  for (let i = 0; i < a.data.length; i += 4) { const d = Math.max(...[0, 1, 2].map((k) => Math.abs(a.data[i + k]! - b.data[i + k]!))); if (d > 0) count++; most = Math.max(most, d); }
  return [count, most];
}
/** Those on the roads are somewhere on their way, so they are left out here. The tests count them. */
Carriers.prototype.follow = function (this: Carriers) { this.root.visible = false; };
async function run(seed: number, size: 'small' | 'medium', dark: boolean, days: number[]) {
  const theme = THEMES[dark ? 'dark' : 'light'], app = new Application(); await app.init({ preference: 'webgl', width: 1000, height: 700, background: theme.fog, antialias: true, preserveDrawingBuffer: true }); app.ticker.stop();
  const atlas = createAtlas(theme, app.renderer), world = startGame({ seed, civilisations: 1, size }, data), feed = new ViewFeed(world, 0, data), known = new KnownMap(feed.told, 'Ashvale');
  const camera = new Camera({ left: 0, top: 0, right: 1e5, bottom: 1e5 }), view = new MapView(known.map, atlas, theme, 1), corner = document.createElement('canvas'), small = new SmallMap(corner, known.map, atlas, theme); camera.resize(1000, 700); camera.lookAt(known.map.start.x, known.map.start.y);
  const copy = (canvas: HTMLCanvasElement): ImageData => { const c = new OffscreenCanvas(canvas.width, canvas.height).getContext('2d')!; c.drawImage(canvas, 0, 0); return c.getImageData(0, 0, canvas.width, canvas.height); };
  const look = (shown: MapView, zoom: number): ImageData => { app.stage.removeChildren(); app.stage.addChild(shown.root); camera.zoomTo(zoom); camera.lookAt(known.map.start.x + 60, known.map.start.y - 40); shown.showLevel(camera.level); do shown.follow(camera); while (shown.busy); for (let i = 0; i < 400; i++) shown.follow(camera); shown.keepUp(); app.render(); return copy(app.canvas); };
  const out: string[] = [];
  for (let day = 0; day <= Math.max(...days); day++) {
    for (let i = 0; i < 20; i++) { step(world, data, [], RULES); feed.next(world); }
    const next = known.update(feed.told); if (next) { view.update(next); small.update(next); }
    // A few pictures a day, as in the game, at a zoom that changes, so that drawings are kept and thrown away.
    view.showDay(day); camera.zoomTo([1.45, 0.9, 0.42][day % 3]!); view.showLevel(camera.level); view.follow(camera); small.follow(camera, view.busy);
    for (let i = 0; i < 4; i++) view.animate(0.5);
    if (!days.includes(day)) continue;
    // The drawing of a building may be a few seconds behind the real work, and people are somewhere on their way.
    view.startAt(0); view.animate(0); view.keepUp();
    const fresh = new MapView(known.map, atlas, theme, 1);
    fresh.showDay(day);
    for (const zoom of [0.31, 0.42, 0.55, 0.9, 1.45]) out.push(`day ${day} zoom ${zoom}: ${apart(look(view, zoom), look(fresh, zoom))}`);
    for (let i = 0; i < 60; i++) small.follow(camera);
    const other = document.createElement('canvas'); new SmallMap(other, known.map, atlas, theme).follow(camera); out.push(`day ${day} small map: ${apart(copy(corner), copy(other))}`);
  }
  return out;
}
Object.assign(globalThis, { run });
