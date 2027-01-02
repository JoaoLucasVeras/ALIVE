import type { GameData } from '@alive/data';
import { fx } from './fx.ts';
import type { World } from './world.ts';

/**
 * For tests of other things: everybody lives with "Elders teach the young", the only choice of Learning
 * that leaves the pace of work as it is.
 */
export function livesByElders({ civilisations }: World): void {
  for (const people of civilisations) {
    people.wayOfLife.learning = 0;
    people.habits.learning = { ...people.habits.learning, toward: 0, now: fx(0) };
  }
}

/** For tests of other things: the same rules in a world where no drought or flood ever comes. */
export function withoutDisasters(data: GameData): GameData {
  const { defaults } = data;
  const disasters = { ...defaults.disasters, quietYears: Infinity };
  return { ...data, defaults: { ...defaults, disasters } };
}
