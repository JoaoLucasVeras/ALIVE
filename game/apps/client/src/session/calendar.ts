import type { GameState, Season } from './session-view.ts';

const DAYS_PER_SEASON = 15;
const SEASONS: readonly Season[] = ['Spring', 'Summer', 'Autumn', 'Winter'];

/** The date after this many whole days. A game begins on the first day of spring in year 1. */
export function dateAfter(days: number): GameState['date'] {
  return {
    year: 1 + Math.floor(days / (DAYS_PER_SEASON * SEASONS.length)),
    season: SEASONS[Math.floor(days / DAYS_PER_SEASON) % SEASONS.length] ?? 'Spring',
    day: 1 + (days % DAYS_PER_SEASON),
  };
}
