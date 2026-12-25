import { SCALE } from '@alive/data/fx';
import { idToCell } from '@alive/hex';
import type { Land, Terrain as Ground } from '@alive/mapgen';
import type { RegionView } from '@alive/sim';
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
export const BELOW_CAMP = 30;

/** The land the player's people knows, ready to draw. */
export function knownMap(view: PlayerView, name: string): SampleMap {
  const home = view.settlements[0]?.regions[0] ?? view.start ?? 0;
  const { x, y } = centre(idToCell(view.size, home));
  const settled = view.settlements.length > 0;
  return {
    size: view.size,
    start: { x, y: y + BELOW_CAMP, zoom: 1.45 },
    phoneStart: { x, y: y + BELOW_CAMP, zoom: 1.2 },
    regions: knownRegions(view),
    coastlines: true,
    // The later stages of a people are not in the world yet.
    bands: true,
    settlements: [],
    river: [],
    roads: [],
    ...(settled && { camp: { cell: idToCell(view.size, home), name } }),
    places: [],
  };
}

/** Regions made before. A region that did not change is the same object, so it is found at once. */
const made = new WeakMap<RegionView, SampleRegion>();

function knownRegions({ size, regions }: Pick<PlayerView, 'size' | 'regions'>): SampleRegion[] {
  return regions.map((region, id) => {
    const cell = idToCell(size, id);
    if (!region) return { cell, owner: undefined, fog: 'hidden' };
    let drawn = made.get(region);
    if (!drawn) made.set(region, (drawn = drawnRegion(region)));
    return drawn;
  });
}

function drawnRegion({ land, now }: RegionView): SampleRegion {
  const wood = now?.deposits.find(({ resource }) => resource === 'wood');
  return {
    ...drawnLand(land),
    ...(wood && wood.size > 0 && { wood: wood.left / wood.size }),
    owner: now?.owner ?? undefined,
    fog: now ? 'clear' : 'dimmed',
  };
}

/** What the map draws of a region's land: its grounds, its rivers and whether it is cold. */
export function drawnLand(land: Land): Omit<SampleRegion, 'owner' | 'fog'> {
  const [main, ...others] = land.mix;
  return {
    cell: { col: land.col, row: land.row },
    ...(main && { terrain: DRAWN[main.terrain] }),
    patches: others.map(({ terrain, share }) => ({
      terrain: DRAWN[terrain],
      share: share / SCALE,
    })),
    rivers: land.rivers,
    cold: land.temperature === 'cold',
  };
}
