import type { GameData } from '@alive/data';
import { TICKS_PER_DAY } from './ticks.ts';

type TimeRules = { defaults: Pick<GameData['defaults'], 'time'> };

/** Whole days since the game began. */
export function dayOf({ tick }: { tick: number }): number {
  return Math.trunc(tick / TICKS_PER_DAY);
}

/** Whether a day falls in winter, the last season of the year. A game begins in spring. */
export function isWinter(day: number, { defaults }: TimeRules): boolean {
  const { daysPerSeason, daysPerYear } = defaults.time;
  return day % daysPerYear >= daysPerYear - daysPerSeason;
}
