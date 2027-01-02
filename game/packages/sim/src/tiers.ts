import type { GameData, TierRow } from '@alive/data';
import type { Fx } from './fx.ts';
import { add, div, fx, mul } from './fx.ts';
import type { Settlement, Tier } from './settlement.ts';
import { TIERS } from './settlement.ts';
import type { World } from './world.ts';

type TierRules = Pick<
  GameData,
  'tiers' | 'eras' | 'technologies' | 'resources' | 'goods' | 'defaults'
>;

/** One thing a place needs to become larger, besides its people. */
export type TierNeed = { done: boolean } & (
  | { kind: 'building'; building: string }
  | { kind: 'food'; days: number }
  | { kind: 'land'; regions: number }
  | { kind: 'technology'; era: string }
);

export interface NextTier {
  tier: Tier;
  people: number;
  needs: TierNeed[];
}

/** What the rules have to know of the world around a place. */
export interface TierFacts {
  /** How many days the food in its store lasts. */
  foodDays: Fx;
  technologies: readonly string[];
  /** Regions beside the place that its people hold. */
  besideOwned: number;
}

export const tierRow = ({ tier }: Pick<Settlement, 'tier'>, { tiers }: Pick<GameData, 'tiers'>) =>
  tiers.find(({ id }) => id === tier);

/** How a place becomes larger, and what it has of that already. Null when nothing larger is built yet. */
export function nextTier(
  home: Pick<Settlement, 'tier' | 'buildings'>,
  facts: TierFacts,
  data: TierRules,
): NextTier | null {
  const tier = TIERS[TIERS.indexOf(home.tier) + 1];
  const row = data.tiers.find(({ id }) => id === tier);
  return tier && row ? { tier, people: row.people, needs: needsOf(row, home, facts, data) } : null;
}

function needsOf(
  { buildings, foodDays, besideOwned, era }: TierRow,
  home: Pick<Settlement, 'buildings'>,
  facts: TierFacts,
  data: TierRules,
): TierNeed[] {
  const needs: TierNeed[] = buildings.map((building) => ({
    ...{ kind: 'building', building },
    done: home.buildings.includes(building),
  }));
  if (foodDays > 0) {
    needs.push({ kind: 'food', days: foodDays, done: facts.foodDays >= fx(foodDays) });
  }
  if (besideOwned > 0) {
    needs.push({ kind: 'land', regions: besideOwned, done: facts.besideOwned >= besideOwned });
  }
  if (era !== null) {
    needs.push({ kind: 'technology', era, done: knowsEra(era, facts.technologies, data) });
  }
  return needs;
}

/** Whether a people knows something of an era, or of a later one. */
function knowsEra(
  era: string,
  known: readonly string[],
  { eras, technologies }: Pick<GameData, 'eras' | 'technologies'>,
): boolean {
  const order = new Map(eras.map((row) => [row.id, row.order]));
  const least = order.get(era) ?? Infinity;
  return technologies.some((row) => known.includes(row.id) && (order.get(row.era) ?? 0) >= least);
}

/** How many days the food in the store of a place lasts for everybody who eats from it. */
export function foodDaysIn(
  { stores, settlements }: { [K in 'stores' | 'settlements']: readonly World[K][number][] },
  home: Pick<Settlement, 'store'>,
  { resources, goods, defaults }: Pick<GameData, 'resources' | 'goods' | 'defaults'>,
): Fx {
  const store = stores.find(({ id }) => id === home.store);
  if (!store) return fx(0);
  const foods = new Set([...resources, ...goods].filter((row) => row.food).map(({ id }) => id));
  const held = store.goods
    .filter(({ good }) => foods.has(good))
    .reduce((sum, { amount }) => add(sum, amount), fx(0));
  const meal = settlements
    .filter((place) => place.store === store.id)
    .reduce((sum, { people }) => add(sum, mul(people, defaults.people.foodPerDay)), fx(0));
  return meal > 0 ? div(held, meal) : fx(0);
}
