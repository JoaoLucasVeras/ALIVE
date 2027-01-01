import type { FoodGroup, GameData } from '@alive/data';
import type { Fx } from '../fx.ts';
import { add, div, fx, min, mul, sub } from '../fx.ts';
import type { Settlement } from '../settlement.ts';
import type { Store } from '../store.ts';
import { amountOf, takeOut } from '../store.ts';
import type { World } from '../world.ts';

const GROUPS: readonly FoodGroup[] = ['staple', 'protein', 'extras'];
/** The foods of each group, what spoils fastest first, because that is eaten first. */
type Pantry = { group: FoodGroup; foods: string[] }[];

/**
 * Everyone eats. Places that share a store share its food too, so either all of them are fed today or
 * none is. What there is gets eaten even when it is not enough.
 */
export function eat(world: World, data: Pick<GameData, 'resources' | 'goods' | 'defaults'>): void {
  const pantry = foodsByGroup(data);
  for (const store of world.stores) {
    const eaters = world.settlements.filter((home) => home.store === store.id && home.people > 0);
    const need = eaters.reduce(
      (sum: Fx, { people }: Settlement) => add(sum, mul(people, data.defaults.people.foodPerDay)),
      fx(0),
    );
    if (need === 0) continue;
    const foodGroups = eatFrom(store, need, pantry);
    for (const home of eaters) {
      home.foodGroups = [...foodGroups];
      home.hungryDays = foodGroups.length > 0 ? 0 : home.hungryDays + 1;
    }
  }
}

/**
 * Takes a day's food, in equal parts from as many groups as can give their part. Says which groups
 * those were, or none when there was not enough.
 */
function eatFrom(store: Store, need: Fx, pantry: Pantry): FoodGroup[] {
  const table = pantry
    .map(({ group, foods }) => ({ group, foods, held: total(store, foods) }))
    .sort((a, b) => b.held - a.held);
  for (let groups = table.length; groups > 0; groups--) {
    // Rounded up, so the last group never has to give more than the others.
    const part = min(need, add(div(need, fx(groups)), groups > 1 ? fx(0.001) : fx(0)));
    if ((table[groups - 1]?.held ?? 0) < part) continue;
    let left = need;
    for (const { foods } of table.slice(0, groups)) left = takeFoods(store, foods, part, left);
    const eaten = new Set(table.slice(0, groups).map(({ group }) => group));
    return GROUPS.filter((group) => eaten.has(group));
  }
  // No group has enough alone. Together they may, and then that counts as one: the largest.
  let left = need;
  for (const { foods } of table) left = takeFoods(store, foods, left, left);
  return left === 0 ? table.slice(0, 1).map(({ group }) => group) : [];
}

/** Takes up to `part`, and no more than is still `left` to eat. Says what is left after it. */
function takeFoods(store: Store, foods: readonly string[], part: Fx, left: Fx): Fx {
  let wanted = min(part, left);
  let after = left;
  for (const food of foods) {
    const taken = takeOut(store, food, wanted);
    wanted = sub(wanted, taken);
    after = sub(after, taken);
  }
  return after;
}

const total = (store: Store, foods: readonly string[]): Fx =>
  foods.reduce((sum: Fx, food) => add(sum, amountOf(store, food)), fx(0));

function foodsByGroup({ resources, goods }: Pick<GameData, 'resources' | 'goods'>): Pantry {
  const all = [...resources, ...goods];
  return GROUPS.map((group) => ({
    group,
    foods: all
      .filter(({ food }) => food === group)
      .sort(
        (a, b) =>
          (b.spoilsPercentPerDay ?? 0) - (a.spoilsPercentPerDay ?? 0) || (a.id < b.id ? -1 : 1),
      )
      .map(({ id }) => id),
  }));
}
