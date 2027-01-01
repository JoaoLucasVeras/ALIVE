// Run by compare.mjs. Draws the names, marks and small camps of mockup 0.2 with the mockup's own code and with the game's.
import { Application } from 'pixi.js';
import { Camera } from '../../../../game/apps/client/src/render/camera.ts';
import { HomeLabels } from '../../../../game/apps/client/src/render/home-labels.ts';
import { HomesView } from '../../../../game/apps/client/src/render/homes-view.ts';
import { centre } from '../../../../game/apps/client/src/render/map-units.ts';
import type { MapHome, SampleMap } from '../../../../game/apps/client/src/render/sample-map.ts';
import { campMap } from '../../../../game/apps/client/src/render/sample-map.ts';
import { createAtlas } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import { THEMES } from '../../../../game/apps/client/src/theme.ts';
import { Painter } from '../../011-larger-world/source/draw.ts';
import { COLS, NORTH, ROWS, WEST, WIDE } from '../../011-larger-world/source/land.ts';
import { sceneAt } from '../../011-larger-world/source/scene.ts';

const WIDTH = 1000, HEIGHT = 700, TIER = ['camp', 'village', 'town', 'city'] as const;
const app = new Application(); await app.init({ preference: 'webgl', width: WIDTH, height: HEIGHT, antialias: true, preserveDrawingBuffer: true }); app.ticker.stop();
/** `what` is names and marks, or the small camps. The mockup's middle of the view is at a region. */
function look(what: 'names' | 'camps', stage: number, col: number, row: number, zoom: number, dark: boolean) {
  const theme = THEMES[dark ? 'dark' : 'light'], scene = sceneAt(stage), towns = scene.world.towns, back = theme.plains;
  const mine = new OffscreenCanvas(WIDTH, HEIGHT).getContext('2d')!, old = document.createElement('canvas'); old.width = WIDTH; old.height = HEIGHT;
  const painter = new Painter(old) as any; painter.width = WIDTH; painter.height = HEIGHT; painter.setTheme(dark ? 'dark' : 'light');
  const c = painter.c as CanvasRenderingContext2D, at = { x: WIDE * (col + 0.5 * (row & 1)), y: 84 * row, z: zoom }, frame = { stage, grown: 1, cam: at, time: 0, seconds: 0, lifted: true };
  c.fillStyle = back; c.fillRect(0, 0, WIDTH, HEIGHT);
  if (what === 'names') painter.labels(scene, frame);
  else { c.setTransform(zoom, 0, 0, zoom, WIDTH / 2 - at.x * zoom, HEIGHT / 2 - at.y * zoom); for (const plan of scene.plans) if (plan.town.tier === 0 && plan.town.place.id !== 0) painter.town(plan, undefined, frame, zoom, false); c.setTransform(1, 0, 0, 1, 0, 0); }
  const homes: MapHome[] = towns.filter((t) => stage === 0 || !t.capital).map((t) => ({ id: t.place.id, name: t.place.name, civ: t.place.civ, tier: TIER[t.tier]!, people: t.people, regions: t.span.length, cell: { col: t.place.cell.c - WEST, row: t.place.cell.r - NORTH }, first: what === 'names' && t.capital, buildings: [] }));
  // From near the mockup names only its first camp.
  const shown = what === 'camps' ? homes.filter(({ id }) => id !== 0) : stage === 0 && zoom >= 0.6 ? homes.filter(({ id }) => id === 0) : homes;
  const map = { size: { cols: COLS, rows: ROWS }, homes: shown } as unknown as SampleMap, camera = new Camera({ left: 0, top: 0, right: 1e6, bottom: 1e6 }), middle = centre({ col: col - WEST, row: row - NORTH });
  camera.resize(WIDTH, HEIGHT); camera.zoomTo(zoom); camera.lookAt(middle.x, middle.y);
  app.stage.removeChildren(); app.renderer.background.color = back;
  if (what === 'names') { const labels = new HomeLabels(map, theme, 1); app.stage.addChild(labels.root); labels.follow(camera); }
  else { const view = new HomesView(map, createAtlas(theme)); app.stage.addChild(view.root); view.root.scale.set(zoom); const { x, y } = camera.toScreen(0, 0); view.root.position.set(x, y); view.follow(camera); for (const { view: camp } of [] as any[]) camp; }
  app.render(); mine.drawImage(app.canvas, 0, 0);
  const a = mine.getImageData(0, 0, WIDTH, HEIGHT).data, b = c.getImageData(0, 0, WIDTH, HEIGHT).data, base = b.slice(0, 3), away = (d: Uint8ClampedArray, i: number, to: (k: number) => number) => Math.max(...[0, 1, 2].map((k) => Math.abs(d[i + k]! - to(k))));
  let ink = 0, inkMine = 0, apart = 0; const corner = [a[0]!, a[1]!, a[2]!]; void base;
  for (let i = 0; i < a.length; i += 4) { if (away(b, i, (k) => corner[k]!) > 60) ink++; if (away(a, i, (k) => corner[k]!) > 60) inkMine++; if (away(a, i, (k) => b[i + k]!) > 60) apart++; }
  return { ink, inkMine, apart, mine: app.canvas.toDataURL(), old: old.toDataURL() };
}
/** The first camp with both huts of mockup 0.1, and the same camp after two houses were built. Counts the pixels that differ. */
function huts(dark: boolean): number {
  const theme = THEMES[dark ? 'dark' : 'light'], atlas = createAtlas(theme), camp = campMap(), camera = new Camera({ left: 0, top: 0, right: 1e6, bottom: 1e6 }); camera.resize(WIDTH, HEIGHT); camera.zoomTo(1.45); camera.lookAt(camp.start.x, camp.start.y); app.renderer.background.color = theme.plains;
  const [a, b] = [[], ['house', 'house']].map((buildings) => {
    const map = { ...camp, homes: camp.homes.map((home) => ({ ...home, buildings })) }, view = new HomesView(map, atlas); if (!buildings.length) view.showHuts([1, 1]); else view.showHuts([0, 0]);
    app.stage.removeChildren(); app.stage.addChild(view.root); view.root.scale.set(1.45); const { x, y } = camera.toScreen(0, 0); view.root.position.set(x, y); view.follow(camera); app.render();
    const c = new OffscreenCanvas(WIDTH, HEIGHT).getContext('2d')!; c.drawImage(app.canvas, 0, 0); return c.getImageData(0, 0, WIDTH, HEIGHT).data;
  }) as [Uint8ClampedArray, Uint8ClampedArray];
  let apart = 0, drawn = 0; for (let i = 0; i < a.length; i += 4) { if ([0, 1, 2].some((k) => a[i + k] !== b[i + k])) apart++; if ([0, 1, 2].some((k) => a[i + k] !== a[k])) drawn++; } if (drawn < 5000) throw new Error('Nothing drawn'); return apart;
}
Object.assign(globalThis, { look, huts });
