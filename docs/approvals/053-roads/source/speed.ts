// Run by speed.mjs. Plays the made-up people as fast as it can, and times what the screen does for every tick that changes the map.
// It times the program's own work. The picture itself is tiny, because the cloud computer has no graphics card to draw it.
import { Application } from 'pixi.js';
import gameData from '@alive/data/game_data.json';
import { loadGameData } from '@alive/data';
import { startGame, step } from '@alive/sim';
import { ViewFeed } from 'CLIENT/session/view-feed.ts';
import * as knownMaps from 'CLIENT/render/known-map.ts';
import { MapView } from 'CLIENT/render/map-view.ts';
import { SmallMap } from 'CLIENT/render/small-map.ts';
import { Camera } from 'CLIENT/render/camera.ts';
import { createAtlas } from 'CLIENT/render/sprites/atlas.ts';
import { THEMES } from 'CLIENT/theme.ts';
import * as roads from 'ROADS';
import { RULES } from './growing.ts';

const data = loadGameData(gameData), { KnownMap, knownMap } = knownMaps as any;
async function run(size: 'medium' | 'large', zoom: number, years: number) {
  const app = new Application(); await app.init({ preference: 'webgl', width: 1280, height: 800, resolution: 0.1 }); app.ticker.stop();
  const theme = THEMES.light, atlas = createAtlas(theme), world = startGame({ seed: 7, civilisations: 1, size }, data), feed = new ViewFeed(world, 0, data);
  const known = KnownMap && new KnownMap(feed.told, 'Ashvale'); let map = known ? known.map : knownMap(feed.told, 'Ashvale');
  const view = new MapView(map, atlas, theme, 1), small = new SmallMap(document.createElement('canvas'), map, atlas, theme), camera = new Camera(view.bounds);
  app.stage.addChild(view.root); camera.resize(1280, 800); camera.zoomTo(zoom); camera.lookAt(map.start.x, map.start.y); view.showLevel(camera.level);
  const gl = (app.renderer as any).gl as WebGL2RenderingContext, pixel = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel), frame = () => { view.animate(0.016); view.follow(camera); (small as any).follow(camera, (view as any).busy); app.render(); }; for (let i = 0; i < 5; i++) frame();
  const took: number[] = [], quiet: number[] = [], slow: string[] = [];
  for (let i = 0; i < years * 1200; i++) {
    step(world, data, [], RULES); const changes = feed.next(world)!;
    if (!changes.regions && !changes.settlements) { if (i % 40 === 7) { const t = performance.now(); frame(); quiet.push(performance.now() - t); wait(); } continue; }
    let t = performance.now(), next;
    if (known) next = known.update(feed.told); else if (changes.regions) next = knownMap(feed.told, 'Ashvale');
    if (next && (roads as any).prepareCourses) { const from = performance.now(); let first = true; for (let done = false; !done; ) { const s = performance.now(), until = s + 3; done = (roads as any).prepareCourses(next, () => performance.now() < until); if (!done) { took.push(performance.now() - s + (first ? from - t : 0)); first = false; if (took.at(-1)! > 16) slow.push(`road ${took.at(-1)!.toFixed(0)}`); } else if (!first) t = s; } }
    const a = performance.now(); if (next) view.update(next); const b = performance.now(); if (next) small.update(next); const c = performance.now(); frame(); const d = performance.now(); wait(); const more: number[] = [];
    // What is left over is drawn in the pictures that follow.
    for (let k = 0; k < 40 && (view as any).busy !== undefined; k++) { const from = performance.now(), was = (view as any).busy; frame(); more.push(performance.now() - from); wait(); if (!was && k > 6) break; }
    took.push(d - t, ...more); if (Math.max(d - t, ...more) > 16) slow.push([i / 20, a - t, b - a, c - b, d - c, ...more].map((n) => n.toFixed(0)).join('/'));
  }
  took.sort((a, b) => a - b); quiet.sort((a, b) => a - b); 
  const at = (list: number[], part: number) => +(list[Math.min(list.length - 1, Math.floor(list.length * part))] ?? 0).toFixed(1);
  return { size, zoom, changes: took.length, half: at(took, 0.5), '99%': at(took, 0.99), most: at(took, 1), over16: took.filter((n) => n > 16).length, quietHalf: at(quiet, 0.5), slow: slow.length, some: slow.slice(0, 6).join('  ') };
}
Object.assign(globalThis, { run });
