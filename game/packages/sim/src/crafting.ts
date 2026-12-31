import type { GameData, Recipe } from '@alive/data';
import type { Fx } from './fx.ts';
import { add, div, fx, min, mul, sub } from './fx.ts';
import type { Settlement } from './settlement.ts';

/** A good that a place makes. */
export interface Making {
  recipe: string;
  /**
   * Work already done on the batch that has begun, in days of one person. Its materials are taken. 0
   * when none has begun.
   */
  work: Fx;
  /** Why somebody had nothing to do today. Null when all of them could work the whole day. */
  stopped: Stopped | null;
}

export type Stopped =
  /** Nobody here knows how to make it, or the design has no number for it yet. */
  | { why: 'technology' }
  /** The building is missing, or too small for everybody. */
  | { why: 'building' }
  /** Each entry is one material there is too little of, or several of which any will do. */
  | { why: 'materials'; missing: string[][] }
  /** The batch is done, but the store has no room for it. */
  | { why: 'full' };

type CraftingRules = Pick<GameData, 'eras' | 'technologies' | 'buildings' | 'defaults'>;

/**
 * The work in one batch, in days of one person inside the building. Mills need two people, so a batch
 * there is twice the work. Null where the design has no number yet, as from the Industrial era on.
 */
export function workPerBatch(
  { technology, building }: Pick<Recipe, 'technology' | 'building'>,
  data: CraftingRules,
): Fx | null {
  const era = data.technologies.find(({ id }) => id === technology)?.era;
  const days = data.eras.find(({ id }) => id === era)?.batchDays ?? null;
  const people = data.buildings.find(({ id }) => id === building)?.workers ?? null;
  return days === null || people === null ? null : mul(days, fx(people));
}

/** How many people can work in all the buildings of one kind that a place has. */
export function placesIn(
  { buildings }: Pick<Settlement, 'buildings'>,
  building: string,
  { defaults }: Pick<GameData, 'defaults'>,
): number {
  return buildings.filter((id) => id === building).length * defaults.crafting.workersPerBuilding;
}

/**
 * The work that some people get done in a day, before tools. Those who find no place in a building
 * work by hand, more slowly, where that is possible.
 */
export function dayOfWork(
  workers: number,
  places: number,
  { byHand }: Pick<Recipe, 'byHand'>,
  { defaults }: Pick<GameData, 'defaults'>,
): Fx {
  const inside = min(fx(workers), fx(places));
  const outside = byHand ? sub(fx(workers), inside) : fx(0);
  return add(inside, div(outside, defaults.crafting.byHandTimeMultiplier));
}
