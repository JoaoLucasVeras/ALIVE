import type { GameData, Resource } from '@alive/data';
import type { Fx } from './fx.ts';
import { fx, mul } from './fx.ts';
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

function winterShare(food: NonNullable<Resource['food']>, { winter }: YieldRules['defaults']): Fx {
  return food === 'protein' ? winter.animalFoodMultiplier : winter.plantFoodMultiplier;
}
