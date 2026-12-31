import type { Building, GameData, Ingredient } from '@alive/data';
import type { Stopped } from './crafting.ts';
import type { Fx } from './fx.ts';
import { fx } from './fx.ts';
import type { Settlement } from './settlement.ts';

/** A building that a place wants, or that is going up. */
export interface Site {
  building: string;
  /** Work done on it, in days of one person. Its materials are taken when this begins. 0 before. */
  work: Fx;
  /** Why the builders could not begin today. Null when they did, or when nobody came to it. */
  stopped: Extract<Stopped, { why: 'technology' | 'materials' }> | null;
}

/** Puts a building at the end of a place's list. The AI does this once it is built. */
export function planBuilding({ sites }: Settlement, building: string): void {
  sites.push({ building, work: fx(0), stopped: null });
}

type CostRules = Pick<GameData, 'eras' | 'resources' | 'recipes'>;

/**
 * What a building costs a people that knows these technologies: the price of the latest era it has
 * reached. As long as it does not know how to make those materials, the earlier price stays, so that
 * nobody who enters the Bronze era without bricks has to stop building houses.
 */
export function costOf(
  { costs }: Pick<Building, 'costs'>,
  known: ReadonlySet<string>,
  { eras, resources, recipes }: CostRules,
): Ingredient[] {
  const knows = (technology: string | null): boolean =>
    technology === null || known.has(technology);
  const reached = new Set(eras.filter(({ signature }) => knows(signature)).map(({ id }) => id));
  const canGet = (good: string): boolean =>
    resources.some(({ id, technology }) => id === good && knows(technology)) ||
    recipes.some(({ makes, technology }) => makes === good && knows(technology));
  const open = costs.filter(
    ({ fromEra, materials }) =>
      reached.has(fromEra) && materials.every(({ goods }) => goods.some(canGet)),
  );
  return (open.at(-1) ?? costs[0])?.materials ?? [];
}
