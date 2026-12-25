// The land of mockup 0.2, drawn by the game itself. Used by compare.mjs only.
import { Application } from '../../../../game/node_modules/pixi.js/lib/index.mjs';
import { Camera } from '../../../../game/apps/client/src/render/camera.ts';
import { MapView } from '../../../../game/apps/client/src/render/map-view.ts';
import { centre } from '../../../../game/apps/client/src/render/map-units.ts';
import type { SampleMap } from '../../../../game/apps/client/src/render/sample-map.ts';
import { createAtlas } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import { currentThemeName, THEMES } from '../../../../game/apps/client/src/theme.ts';
import { CELLS, COLS, NORTH, RIVERS, ROWS, WEST, WIDE } from '../../011-larger-world/source/land.ts';

// Moving everything by an even number of rows and columns keeps every region's shape and shade.
const map: SampleMap = {
  size: { cols: COLS, rows: ROWS }, start: { x: 0, y: 0, zoom: 1 }, coastlines: true, settlements: [], river: [], roads: [], places: [],
  regions: CELLS.map((h) => ({ cell: { col: h.c - WEST, row: h.r - NORTH }, terrain: h.t, owner: undefined, fog: 'clear' })),
};
// The mockup's own rivers: they run through the middle of regions, and the game's along the edges.
Object.assign(globalThis, { mockupRivers: RIVERS.map(({ points, width }) => ({ width, points: points.map(([x, y]) => ({ x: x - WEST * WIDE, y: y - NORTH * 84 })) })) });
const app = new Application();
await app.init({ preference: 'webgl', resizeTo: window, antialias: true, preserveDrawingBuffer: true });
document.body.append(app.canvas);
const theme = THEMES[currentThemeName()];
const view = new MapView(map, createAtlas(theme), theme, 1);
app.stage.addChild(view.root);
app.ticker.stop();
Object.assign(window, {
  // Looks at the middle of a region, so that both are lined up there.
  look(col: number, row: number, zoom: number) {
    const camera = new Camera(view.bounds);
    camera.resize(innerWidth, innerHeight);
    camera.zoomTo(zoom);
    const { x, y } = centre({ col: col - WEST, row: row - NORTH });
    camera.lookAt(x, y);
    view.showLevel(camera.level);
    view.follow(camera);
    app.render();
  },
});
Object.assign(globalThis, { ready: true });
