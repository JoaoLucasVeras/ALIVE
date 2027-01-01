import type { Settlement, Store } from '@alive/sim';
import { toNumber, workersOf } from '@alive/sim';
import { DESIGN } from './design-data.ts';
import type { WorldState } from './worker-session.ts';

/** Everything people can eat. */
export const FOOD_IDS: ReadonlySet<string> = new Set(
  [...DESIGN.resources, ...DESIGN.goods].filter((row) => row.food).map(({ id }) => id),
);

/** How many days the food of a place lasts, for everybody who eats from its store. */
export function foodDaysLeft(world: WorldState, home: Settlement): number {
  const eaters = sharing(world, home).reduce((sum, { people }) => sum + toNumber(people), 0);
  const eaten = eaters * toNumber(DESIGN.defaults.people.foodPerDay);
  const held = goodsOf(world, home)
    .filter(({ good }) => FOOD_IDS.has(good))
    .reduce((sum, { amount }) => sum + toNumber(amount), 0);
  return eaten > 0 ? held / eaten : 0;
}

/** How many days the tools of a place last, when everybody works with them. */
export function toolDaysLeft(world: WorldState, home: Settlement): number {
  const workers = sharing(world, home).reduce((sum, place) => sum + workersOf(place, DESIGN), 0);
  const goods = goodsOf(world, home);
  const days = DESIGN.tools.reduce((sum, { good, lifetimeDays }) => {
    const held = goods.find((row) => row.good === good)?.amount;
    return held && lifetimeDays ? sum + toNumber(held) * toNumber(lifetimeDays) : sum;
  }, 0);
  return workers > 0 ? days / workers : 0;
}

const sharing = ({ settlements }: WorldState, home: Settlement): readonly Settlement[] =>
  home.store === null ? [home] : settlements.filter(({ store }) => store === home.store);
const goodsOf = ({ stores }: WorldState, home: Settlement): Store['goods'] =>
  stores.find(({ id }) => id === home.store)?.goods ?? [];
