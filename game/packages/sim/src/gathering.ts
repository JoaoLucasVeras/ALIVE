import type { GameData, Resource } from '@alive/data';
import type { Fx } from './fx.ts';
import { fx, mul } from './fx.ts';
import type { Knowledge } from './knowledge.ts';
import { isWinter } from './season.ts';

type YieldRules = { defaults: Pick<GameData['defaults'], 'people' | 'time' | 'winter'> };

/**
 * What one worker brings home on this day, before tools. In winter plants and animals give less food;
 * wood, stone and everything else stay the same. Null where the design has no number yet.
 */
export function yieldOn(day: number, resource: Resource, { defaults }: YieldRules): Fx | null {
  const { food, perWorkerPerDay } = resource;
  if (perWorkerPerDay === null || food === null) return perWorkerPerDay;
  const usual = mul(perWorkerPerDay, defaults.people.foodWorkMultiplier);
  return mul(usual, isWinter(day, { defaults }) ? winterShare(food, defaults) : fx(1));
}

/** What one worker of a people brings home on this day, with what it knows. */
export function yieldWith(
  { yields }: Pick<Knowledge, 'yields'>,
  day: number,
  resource: Resource,
  rules: YieldRules,
): Fx | null {
  const usual = yieldOn(day, resource, rules);
  return usual === null ? null : mul(usual, yields.get(resource.id) ?? fx(1));
}

function winterShare(food: NonNullable<Resource['food']>, { winter }: YieldRules['defaults']): Fx {
  return food === 'protein' ? winter.animalFoodMultiplier : winter.plantFoodMultiplier;
}
