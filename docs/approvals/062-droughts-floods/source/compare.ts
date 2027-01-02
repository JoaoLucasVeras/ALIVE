// The game's own drawing of a drought and a flood, with the camp and the land of the approved mockup.
import 'pixi.js/unsafe-eval';
import { cellToId } from '../../../../game/packages/hex/src/index.ts';
import { Camera } from '../../../../game/apps/client/src/render/camera.ts';
import { luckOf } from '../../../../game/apps/client/src/render/dress.ts';
import { centre, HEX_WIDTH } from '../../../../game/apps/client/src/render/map-units.ts';
import { MapView } from '../../../../game/apps/client/src/render/map-view.ts';
import { keepRivers } from '../../../../game/apps/client/src/render/rivers.ts';
import type { MapHome, SampleMap, SampleRegion } from '../../../../game/apps/client/src/render/sample-map.ts';
import { ALWAYS_SUMMER } from "../../../../game/apps/client/src/render/season.ts";
import { Stage } from '../../../../game/apps/client/src/render/stage.ts';
import { wholeLand } from '../../../../game/apps/client/src/render/whole-land.ts';
import { currentThemeName, shareWithStyles, THEMES } from '../../../../game/apps/client/src/theme.ts';

const land = wholeLand(13, { size: 'small' }), start = land.regions.reduce((a, b) => { const away = ({ cell }: typeof a) => { const { x, y } = centre(cell); return Math.hypot(x - land.start.x, y - land.start.y); }; return away(b) < away(a) ? b : a; }).cell;
const jobs = ([['berries', 4], ['grain', 4], ['wood', 3], ['game', 2], ['fish', 2], ['clay', 1]] as const).map(([resource, workers]) => ({ kind: 'gather' as const, resource, workers }));
const home: MapHome = { id: 0, name: 'Ashvale', civ: 0, tier: 'camp', people: 27, cell: start, regions: 1, first: true, buildings: ['house', 'storehouse', 'house', 'farm', 'house', 'farm'], jobs };
const plain: SampleMap = { ...land, bands: true, homes: [home] }; plain.regions[cellToId(plain.size, start)]!.owner = 0;
const middle = centre(start), away = ({ cell }: SampleRegion) => { const c = centre(cell); return Math.hypot(c.x - middle.x, c.y - middle.y) / HEX_WIDTH; }, isLand = ({ terrain }: SampleRegion) => terrain && terrain !== 'water';
const HARD = { drought: { starts: 75, ends: 90, hits: (r: SampleRegion) => isLand(r) && (away(r) < 1.9 + 1.3 * luckOf(r.cell.col, r.cell.row, 9) || away(r) < 1.1) }, flood: { starts: 71, ends: 79, hits: (r: SampleRegion) => isLand(r) && (r.rivers ?? []).length > 0 && away(r) < 2.3 } };
const stage = await Stage.open(document.getElementById('map')!), theme = THEMES[currentThemeName()]; shareWithStyles(theme); stage.atlas.paint(theme); stage.app.renderer.background.color = theme.fog;
let view: MapView | undefined, camera: Camera; const fit = (): void => camera.resize(stage.app.screen.width, stage.app.screen.height);
function choose(kind: 'drought' | 'flood', day: number, zoom: number): void {
  const { starts, ends, hits } = HARD[kind], map: SampleMap = { ...plain, regions: plain.regions.map((r) => (hits(r) ? { ...r, hard: { kind, starts, ends } } : r)) }; keepRivers(plain, map);
  view?.root.destroy({ children: true }); view = new MapView(map, stage.atlas, theme, stage.sharpness); camera = new Camera(view.bounds); camera.smooth = false; stage.app.stage.addChild(view.root); fit(); view.paint(theme, stage.sharpness); stage.atlas.showSeason(ALWAYS_SUMMER); view.keepUp(); camera.onLevelChange((l) => view!.showLevel(l)); camera.zoomTo(zoom); camera.lookAt(middle.x, middle.y + 10); view.showLevel(camera.level); view.showDay(starts + day); view.animate(0);
}
stage.app.ticker.add(() => view?.follow(camera)); Object.assign(globalThis, { ready: true, choose, busy: () => view?.busy });
