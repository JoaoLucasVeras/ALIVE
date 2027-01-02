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
