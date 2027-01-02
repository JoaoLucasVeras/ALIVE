import type { FoodGroup, GameData } from '@alive/data';
import type { Fx } from '../fx.ts';
import { add, div, fx, max, min, mul, sub } from '../fx.ts';
import type { Settlement } from '../settlement.ts';
import type { Store } from '../store.ts';
import { amountOf, takeOut } from '../store.ts';
import type { World } from '../world.ts';

const GROUPS: readonly FoodGroup[] = ['staple', 'protein', 'extras'];
/** The foods of each group, what spoils fastest first, because that is eaten first. */
type Pantry = { group: FoodGroup; foods: string[] }[];
/** How much of each good stays in the store. */
type Kept = ReadonlyMap<string, Fx>;
const NOTHING: Kept = new Map();

/**
 * Everyone eats. Places that share a store share its food too, so either all of them are fed today or
 * none is. What there is gets eaten even when it is not enough. Food that people keep to learn
 * something new from is only eaten when the rest does not feed everybody.
 */
export function eat(
  world: World,
  data: Pick<GameData, 'resources' | 'goods' | 'defaults' | 'technologies'>,
): void {
  const pantry = foodsByGroup(data);
  for (const store of world.stores) {
    const eaters = world.settlements.filter((home) => home.store === store.id && home.people > 0);
    const need = eaters.reduce(
      (sum: Fx, { people }: Settlement) => add(sum, mul(people, data.defaults.people.foodPerDay)),
      fx(0),
    );
    if (need === 0) continue;
    const kept = keptFor(world, store, data);
    const free = pantry.reduce((sum, { foods }) => add(sum, total(store, foods, kept)), fx(0));
    const foodGroups = eatFrom(store, need, pantry, free >= need ? kept : NOTHING);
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
function eatFrom(store: Store, need: Fx, pantry: Pantry, kept: Kept): FoodGroup[] {
  const table = pantry
    .map(({ group, foods }) => ({ group, foods, held: total(store, foods, kept) }))
    .sort((a, b) => b.held - a.held);
  for (let groups = table.length; groups > 0; groups--) {
    // Rounded up, so the last group never has to give more than the others.
    const part = min(need, add(div(need, fx(groups)), groups > 1 ? fx(0.001) : fx(0)));
    if ((table[groups - 1]?.held ?? 0) < part) continue;
    let left = need;
    for (const { foods } of table.slice(0, groups))
      left = takeFoods(store, foods, part, left, kept);
    const eaten = new Set(table.slice(0, groups).map(({ group }) => group));
    return GROUPS.filter((group) => eaten.has(group));
  }
  // No group has enough alone. Together they may, and then that counts as one: the largest.
  let left = need;
  for (const { foods } of table) left = takeFoods(store, foods, left, left, kept);
  return left === 0 ? table.slice(0, 1).map(({ group }) => group) : [];
}

/** Takes up to `part`, and no more than is still `left` to eat. Says what is left after it. */
function takeFoods(store: Store, foods: readonly string[], part: Fx, left: Fx, kept: Kept): Fx {
  let wanted = min(part, left);
  let after = left;
  for (const food of foods) {
    const taken = takeOut(store, food, min(wanted, freeOf(store, food, kept)));
    wanted = sub(wanted, taken);
    after = sub(after, taken);
  }
  return after;
}

const freeOf = (store: Store, food: string, kept: Kept): Fx =>
  max(fx(0), sub(amountOf(store, food), kept.get(food) ?? fx(0)));

const total = (store: Store, foods: readonly string[], kept: Kept): Fx =>
  foods.reduce((sum: Fx, food) => add(sum, freeOf(store, food, kept)), fx(0));

/** What the people of this store need to begin learning what they chose. */
function keptFor(
  world: World,
  store: Store,
  { technologies }: Pick<GameData, 'technologies'>,
): Kept {
  const [home] = world.settlements.filter((each) => each.store === store.id);
  const next = world.civilisations.find(({ id }) => id === home?.civ)?.research.next;
  const needs = technologies.find(({ id }) => id === next)?.needs ?? [];
  return new Map(needs.map(({ good, qty }) => [good, qty]));
}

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
