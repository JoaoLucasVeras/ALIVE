import type { GameData } from '@alive/data';
import { fx } from './fx.ts';
import { createSettlement } from './settlement.ts';
import { updateSight } from './sight.ts';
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
    const home = world.regions[start];
    if (!home)
      throw new RangeError(`People ${civ} begins in region ${start}, which does not exist`);
    home.owner = civ;
    const camp = createSettlement(world.settlements.length, civ, start);
    world.settlements.push({ ...camp, people: FIRST_CAMP_PEOPLE });
  });
  updateSight(world, data);
}
