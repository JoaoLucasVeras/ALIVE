import type { GameData } from '@alive/data';
import { fx } from './fx.ts';
import { createSettlement } from './settlement.ts';
import { updateSight } from './sight.ts';
import { coverLand } from './spreading.ts';
import type { World } from './world.ts';

/** How many people a camp starts with (docs/GAME_VISION.md, the table of tiers). */
export const FIRST_CAMP_PEOPLE = fx(10);

/**
 * Settles every people in a new world: a camp of ten where it begins, on land that is its own, and
 * a first look around. A people without a place to begin, on a map made by hand, gets none.
 */
export function placeFirstCamps(world: World, data: Pick<GameData, 'defaults'>): void {
  if (world.tick > 0 || world.settlements.length > 0) {
    throw new RangeError('First camps belong in a new world, with nobody in it yet');
  }
  world.starts.forEach((start, civ) => {
    if (!world.regions[start])
      throw new RangeError(`People ${civ} begins in region ${start}, which does not exist`);
    const camp = createSettlement(world.settlements.length, civ, start);
    coverLand(world, camp, start, data);
    world.settlements.push({ ...camp, people: FIRST_CAMP_PEOPLE });
  });
  updateSight(world, data);
}
