import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { createStream } from '@alive/data/rng';
import { idToCell } from '@alive/hex';
import type { MapSettings } from '@alive/mapgen';
import { generateMap, USUAL_MAP } from '@alive/mapgen';
import { drawnLand } from './known-map.ts';
import { centre } from './map-units.ts';
import type { SampleMap } from './sample-map.ts';

/**
 * All the land of a world, without fog and without a game, for looking at maps and for speed tests.
 * A usual world with this number has the same land. `wood` is how much of every forest is left.
 */
export function wholeLand(seed: number, settings: Partial<MapSettings> = {}, wood = 1): SampleMap {
  const map = generateMap(
    { ...USUAL_MAP, civilisations: 1, ...settings },
    createStream(seed, 'map'),
    loadGameData(gameData).resources,
  );
  const { x, y } = centre(idToCell(map.size, map.starts[0] ?? 0));
  return {
    size: map.size,
    start: { x, y, zoom: 0.9 },
    regions: map.regions.map((land) => ({
      ...drawnLand(land),
      owner: undefined,
      wood,
      fog: 'clear',
    })),
    coastlines: true,
    settlements: [],
    river: [],
    roads: [],
    places: [],
  };
}
