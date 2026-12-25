// The land, peoples and fog of mockup 0.2, drawn by the game itself. Used by compare.mjs only.
import { Application } from '../../../../game/node_modules/pixi.js/lib/index.mjs';
import { Camera } from '../../../../game/apps/client/src/render/camera.ts';
import { MapView } from '../../../../game/apps/client/src/render/map-view.ts';
import { centre } from '../../../../game/apps/client/src/render/map-units.ts';
import type { SampleMap } from '../../../../game/apps/client/src/render/sample-map.ts';
import { SmallMap } from '../../../../game/apps/client/src/render/small-map.ts';
import { createAtlas } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import { currentThemeName, THEMES } from '../../../../game/apps/client/src/theme.ts';
import { CELLS, COLS, NORTH, RIVERS, ROWS, WEST, WIDE } from '../../011-larger-world/source/land.ts';
import { worldAt } from '../../011-larger-world/source/peoples.ts';

// The mockup's own rivers: they run through the middle of regions, and the game's along the edges.
Object.assign(globalThis, { mockupRivers: RIVERS.map(({ points, width }) => ({ width, points: points.map(([x, y]) => ({ x: x - WEST * WIDE, y: y - NORTH * 84 })) })) });
const mapAt = (stage: number, lifted: boolean): SampleMap => {
  const world = worldAt(stage);
  return {
    size: { cols: COLS, rows: ROWS }, start: { x: 0, y: 0, zoom: 1 }, coastlines: true, settlements: [], river: [], roads: [], places: [], bands: stage === 0,
    regions: CELLS.map((h) => {
      const owner = world.owner[h.i]!;
      // The mockup marks only the player's own band.
      const held = stage === 0 ? world.towns[0]!.span.includes(h.i) : owner >= 0;
      return { cell: { col: h.c - WEST, row: h.r - NORTH }, terrain: h.t, owner: held ? owner : undefined, fog: lifted ? 'clear' as const : (['clear', 'dimmed', 'hidden'] as const)[world.fog[h.i]!]! };
    }),
  };
};
const app = new Application();
await app.init({ preference: 'webgl', resizeTo: window, antialias: true, preserveDrawingBuffer: true });
document.body.append(app.canvas);
const theme = THEMES[currentThemeName()], atlas = createAtlas(theme);
app.ticker.stop();
Object.assign(window, {
  // Looks at the middle of a region, so that both are lined up there.
  look(stage: number, lifted: boolean, col: number, row: number, zoom: number) {
    app.stage.removeChildren();
    const map = mapAt(stage, lifted), view = new MapView(map, atlas, theme, 1), camera = new Camera(view.bounds);
    app.renderer.background.color = lifted ? theme.water : theme.fog;
    app.stage.addChild(view.root);
    camera.resize(innerWidth, innerHeight);
    camera.zoomTo(zoom);
    const { x, y } = centre({ col: col - WEST, row: row - NORTH });
    camera.lookAt(x, y);
    view.showLevel(camera.level);
    view.follow(camera);
    app.render();
    const small = document.createElement('canvas');
    new SmallMap(small, map, atlas, theme).follow(camera);
    return small.toDataURL();
  },
});
Object.assign(globalThis, { ready: true });
