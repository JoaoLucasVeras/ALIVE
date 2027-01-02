import type { GameData } from '@alive/data';
import { coverLand, spreadChoices, stateIn } from '../spreading.ts';
import type { World } from '../world.ts';

/**
 * A place with more people than room works on the best free region beside it, and covers it after some
 * days. When there is room again, that work stops. Land is never given up. Places go in the order of
 * their ids, so two never take the same region.
 */
export function spreadPlaces(world: World, data: GameData): void {
  for (const home of world.settlements) {
    if (stateIn(world, home, data) !== 'spreading') {
      home.spreadDays = 0;
      continue;
    }
    home.spreadDays += 1;
    if (home.spreadDays < data.defaults.spreading.days) continue;
    const [best] = spreadChoices(world, home, data);
    if (!best) continue;
    home.regions = [...home.regions, best.region];
    coverLand(world, home, best.region, data);
    home.spreadDays = 0;
  }
}
