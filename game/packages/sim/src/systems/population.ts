import type { GameData } from '@alive/data';
import type { Fx } from '../fx.ts';
import { add, div, fx, max, min, mul, sub } from '../fx.ts';
import { roomFor } from '../population.ts';
import { strengthsOf } from '../roles.ts';
import type { World } from '../world.ts';

/**
 * Births and deaths, after everyone has eaten. A fed place with room grows, faster on a varied diet.
 * A hungry one stops at once, and loses people once it has been hungry for more days than it can bear.
 */
export function updatePopulation(world: World, data: Pick<GameData, 'defaults' | 'roles'>): void {
  const rules = data.defaults.people;
  for (const home of world.settlements) {
    if (home.hungryDays > rules.hungryDaysBeforeLoss) {
      const left = sub(home.people, share(home.people, rules.hungerLossPercentPerDay));
      // Less than one person is nobody.
      home.people = left < fx(1) ? fx(0) : left;
    } else if (home.foodGroups.length > 0) {
      const faster = rules.growthByFoodGroups[home.foodGroups.length - 1] ?? fx(1);
      const usual = mul(share(home.people, rules.growthPercentPerDay), faster);
      const born = mul(usual, strengthsOf(home, data).growth);
      // A place with more people than homes keeps them, but does not grow.
      home.people = max(home.people, min(roomFor(home, data), add(home.people, born)));
    }
    // Nobody is left to be hungry or fed.
    if (home.people === 0) [home.hungryDays, home.foodGroups] = [0, []];
  }
}

const share = (whole: Fx, percent: Fx): Fx => div(mul(whole, percent), fx(100));
