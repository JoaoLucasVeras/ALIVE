import type { GameData } from '@alive/data';
import type { Fx } from '../fx.ts';
import { add, div, fx, max, min, mul, sub } from '../fx.ts';
import { placesTooFar } from '../places.ts';
import { roomFor } from '../population.ts';
import { strengthsOf } from '../roles.ts';
import { isCrowded, stateIn } from '../spreading.ts';
import type { World } from '../world.ts';

/**
 * Births and deaths, after everyone has eaten. A fed place with room grows, faster on a varied diet.
 * One with more people than its land has room for, or beyond what its people holds well, grows more slowly. A hungry one stops at once, and loses people once it has been hungry for more days than it can bear.
 */
export function updatePopulation(
  world: World,
  data: Pick<GameData, 'defaults' | 'roles' | 'tiers'>,
): void {
  const tooFar = placesTooFar(world, data);
  const rules = data.defaults.people;
  for (const home of world.settlements) {
    if (home.hungryDays > rules.hungryDaysBeforeLoss) {
      const left = sub(home.people, share(home.people, rules.hungerLossPercentPerDay));
      // Less than one person is nobody.
      home.people = left < fx(1) ? fx(0) : left;
    } else if (home.foodGroups.length > 0) {
      const faster = rules.growthByFoodGroups[home.foodGroups.length - 1] ?? fx(1);
      const usual = mul(share(home.people, rules.growthPercentPerDay), faster);
      const crowded = isCrowded(stateIn(world, home, data));
      const room = crowded ? data.defaults.spreading.crowdedGrowthMultiplier : fx(1);
      const held = tooFar.has(home.id) ? data.defaults.places.farGrowthMultiplier : fx(1);
      // The two do not add up: the slower one counts.
      const born = mul(mul(usual, strengthsOf(home, data).growth), min(room, held));
      // A place with more people than homes keeps them, but does not grow.
      home.people = max(home.people, min(roomFor(home, data), add(home.people, born)));
    }
    // Nobody is left to be hungry or fed.
    if (home.people === 0) [home.hungryDays, home.foodGroups] = [0, []];
  }
}

const share = (whole: Fx, percent: Fx): Fx => div(mul(whole, percent), fx(100));
