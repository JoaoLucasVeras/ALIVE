import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { createStream } from '@alive/data/rng';
import type { Cell, GridSize } from '@alive/hex';
import { distance, idToCell, neighbourIds } from '@alive/hex';
import type { MapSettings } from '@alive/mapgen';
import { generateMap, isWater, PEOPLES, USUAL_MAP } from '@alive/mapgen';
import { drawnLand } from './known-map.ts';
import { centre } from './map-units.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';

/** How far the land of the made-up peoples reaches, and how far their neighbours see past it. */
const REACH = 7;
const SIGHT = 4;

/**
 * All the land of a world, without fog and without a game, for looking at maps and for speed tests.
 * A usual world with this number has the same land. `wood` is how much of every forest is left.
 *
 * With `peoples` every people of the world holds the land around where it begins, to look at borders
 * before any people can grow. That is no rule of the game. With `fog` it is what the first one sees.
 */
export function wholeLand(
  seed: number,
  settings: Partial<MapSettings> = {},
  { wood = 1, peoples = false, fog = false } = {},
): SampleMap {
  const chosen = { ...USUAL_MAP, ...settings };
  const map = generateMap(
    { civilisations: peoples ? PEOPLES[chosen.size] : 1, ...chosen },
    createStream(seed, 'map'),
    loadGameData(gameData).resources,
  );
  const owners = peoples ? shareOut(map.size, map.regions.map(isWater), map.starts) : [];
  const ours = owners.flatMap((owner, id) => (owner === 0 ? [idToCell(map.size, id)] : []));
  const fogAt = (cell: Cell): SampleRegion['fog'] => {
    if (!fog) return 'clear';
    const away = Math.min(...ours.map((mine) => distance(mine, cell)));
    return away <= SIGHT ? 'clear' : away <= SIGHT + 2 ? 'dimmed' : 'hidden';
  };
  const { x, y } = centre(idToCell(map.size, map.starts[0] ?? 0));
  return {
    size: map.size,
    start: { x, y, zoom: 0.9 },
    regions: map.regions.map((land, id) => ({
      ...drawnLand(land),
      owner: owners[id],
      wood,
      fog: fogAt(land),
    })),
    coastlines: true,
    homes: [],
    settlements: [],
    river: [],
    roads: [],
    places: [],
  };
}

/** Gives every people the land around its start, up to where it meets the sea or another people. */
function shareOut(
  size: GridSize,
  water: readonly boolean[],
  starts: readonly number[],
): (number | undefined)[] {
  const owners = new Array<number | undefined>(water.length).fill(undefined);
  starts.forEach((start, civ) => (owners[start] = civ));
  let edge = [...starts];
  for (let step = 0; step < REACH; step++) {
    const next: number[] = [];
    for (const id of edge) {
      for (const near of neighbourIds(size, id)) {
        if (water[near] || owners[near] !== undefined) continue;
        owners[near] = owners[id];
        next.push(near);
      }
    }
    edge = next;
  }
  return owners;
}
