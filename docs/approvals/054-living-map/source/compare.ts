// The mockup's four places, drawn by the game's own map: the same land, houses, roads and jobs.
import 'pixi.js/unsafe-eval';
import type { Workers, WorkPlan } from '../../../../game/packages/sim/src/jobs.ts';
import { shareWorkers } from '../../../../game/packages/sim/src/jobs.ts';
import { cellToId } from '../../../../game/packages/hex/src/index.ts';
import { Camera } from '../../../../game/apps/client/src/render/camera.ts';
import { MIDDLE_WAY } from '../../../../game/apps/client/src/render/camp-life.ts';
import { centre } from '../../../../game/apps/client/src/render/map-units.ts';
import { MapView } from '../../../../game/apps/client/src/render/map-view.ts';
import type { MapHome, RoadLink, SampleMap } from '../../../../game/apps/client/src/render/sample-map.ts';
import { campMap } from '../../../../game/apps/client/src/render/sample-map.ts';
import { Stage } from '../../../../game/apps/client/src/render/stage.ts';

const at = (col: number, row: number) => ({ col, row }), houses = (n: number): string[] => Array.from({ length: n }, () => 'house');
const gather = (resource: string, share: number) => ({ kind: 'gather', resource, share }) as const, craft = (recipe: string, share: number) => ({ kind: 'craft', recipe, share }) as const, haul = (share: number) => ({ kind: 'haul', share }) as const, learn = (share: number) => ({ kind: 'learn', share }) as const;
const PLANS: WorkPlan[] = [
  [gather('berries', 3), gather('wood', 3), gather('game', 2), gather('fish', 2), gather('clay', 1), gather('reeds', 1), craft('flint_tools', 1), haul(2)] as WorkPlan,
  [gather('grain', 20), gather('wood', 14), gather('game', 10), gather('berries', 8), gather('wild_grain', 5), craft('smoked_food', 6), craft('baskets', 4), craft('hide_clothing', 4), craft('charcoal', 3), haul(14), learn(12)] as WorkPlan,
  [gather('stone', 4), gather('wood', 2), gather('game', 1), haul(1)] as WorkPlan, [gather('game', 3), gather('wild_grain', 3), gather('berries', 2), gather('wood', 1), haul(2)] as WorkPlan,
];
const home = (id: number, name: string, col: number, row: number, people: number, buildings: string[]): MapHome => ({ id, name, civ: 0, tier: people >= 50 ? 'village' : 'camp', people, cell: at(col, row), regions: 1, first: id === 0, buildings, jobs: shareWorkers(Math.floor(people * 0.6), PLANS[id]!) as Workers[] });
export function fourPlaces(): SampleMap {
  const map = campMap(); delete map.smoke; map.places = []; map.coastlines = true;
  map.homes = [
    home(0, 'Ashvale', 5, 6, 24, [...houses(2), 'storehouse', 'house', 'knappers_hut']),
    home(1, 'Oakridge', 4, 4, 80, [...houses(3), 'storehouse', 'farm', ...houses(3), 'smokehouse', 'weaver_hut', ...houses(3), 'farm', 'tannery', ...houses(3), 'charcoal_kiln', ...houses(2)]),
    home(2, 'Stonegate', 7, 3, 14, ['house', 'storehouse']), home(3, 'Riverbend', 8, 6, 18, [...houses(2), 'storehouse']),
  ];
  for (const region of map.regions) { region.fog = region.fog === 'hidden' ? 'dimmed' : 'clear'; if (map.homes.some(({ cell }) => cell.col === region.cell.col && cell.row === region.cell.row)) region.owner = 0; }
  map.roadLinks = [[at(5, 6), at(4, 5), at(4, 4)], [at(5, 6), at(6, 6), at(7, 6), at(8, 6)], [at(4, 4), at(5, 3), at(6, 3), at(7, 3)]].flatMap((cells) => cells.slice(1).map((b, i) => [cells[i]!, b] as const)).map(([a, b], id): RoadLink => (cellToId(map.size, a) < cellToId(map.size, b) ? { id, from: a, to: b } : { id, from: b, to: a }));
  return map;
}
const place = document.getElementById('map');
if (place) {
  let map = fourPlaces(), clock = 0, paused = false; const stage = await Stage.open(place), view = new MapView(map, stage.atlas, stage.theme, stage.sharpness), camera = new Camera(view.bounds);
  view.showLife({ ...MIDDLE_WAY, neighbours: 2 }); stage.app.stage.addChild(view.root); camera.resize(stage.app.screen.width, stage.app.screen.height); view.showLevel(camera.level); camera.onLevelChange((level) => view.showLevel(level));
  const goHome = (i: number, zoom: number): void => { const { x, y } = centre(map.homes[i]!.cell); camera.stopZoom(); camera.zoomTo(zoom); camera.lookAt(x, y + 6); }; goHome(1, 1.9);
  stage.app.ticker.add((t) => { const seconds = paused ? 0 : Math.min(0.05, t.elapsedMS / 1000); clock += seconds; if (!paused) view.animate(seconds); view.showDay(clock / 2); view.follow(camera); });
  Object.assign(globalThis, { ready: true, goHome, season: (i: number) => { clock = i * 30; }, wheel: () => { map = { ...map, wheel: !map.wheel }; view.update(map); }, pause: () => { paused = !paused; } });
}
