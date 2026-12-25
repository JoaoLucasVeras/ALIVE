import { idToCell } from '@alive/hex';
import type { Terrain as Ground } from '@alive/mapgen';
import { mainTerrain } from '@alive/mapgen';
import type { PlayerView } from '../session/player-view.ts';
import { centre } from './map-units.ts';
import type { SampleMap, SampleRegion, Terrain } from './sample-map.ts';

const DRAWN: Readonly<Record<Ground, Terrain>> = {
  plains: 'plains',
  forest: 'forest',
  hills: 'hills',
  mountain: 'mountain',
  desert: 'desert',
  wetland: 'wetland',
  tundra: 'tundra',
  lake: 'water',
  sea: 'water',
};

/** Where the camp stands on the screen: a little above the middle, as in the mockup. */
const BELOW_CAMP = 30;

/**
 * The land the player's people knows, for the map that draws the mockup's. Each region gets its main
 * ground only. Patches come with item 35, rivers with item 36.
 */
export function knownMap(view: PlayerView, name: string): SampleMap {
  const home = view.settlements[0]?.regions[0] ?? view.start ?? 0;
  const { x, y } = centre(idToCell(view.size, home));
  const settled = view.settlements.length > 0;
  return {
    size: view.size,
    start: { x, y: y + BELOW_CAMP, zoom: 1.45 },
    phoneStart: { x, y: y + BELOW_CAMP, zoom: 1.2 },
    regions: view.regions.map((region, id): SampleRegion => {
      const cell = idToCell(view.size, id);
      if (!region) return { cell, owner: undefined, fog: 'hidden' };
      return {
        cell,
        terrain: DRAWN[mainTerrain(region.land)],
        owner: region.now?.owner ?? undefined,
        fog: region.now ? 'clear' : 'dimmed',
      };
    }),
    settlements: [],
    river: [],
    roads: [],
    ...(settled && { camp: { cell: idToCell(view.size, home), name } }),
    places: [],
  };
}
