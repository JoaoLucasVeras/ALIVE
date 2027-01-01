import type { Guidance, Habits, LifeArea } from '@alive/sim';
import { LIFE_AREAS } from '@alive/sim';
import { DESIGN } from './design-data.ts';
import type { WayChange } from './session-view.ts';

/** How many days the panel says that a new way has settled in. */
const SAID_DAYS = 3;
/** How long a change takes. */
const SEASON = DESIGN.defaults.time.daysPerSeason;

export interface KeptWays {
  before?: Habits;
  settled: (readonly [LifeArea, number])[];
}

/** Watches the habits of a people day by day, to tell when a new way of life has settled in. */
export class WayHistory {
  #before: Habits | undefined;
  /** The day on which an area settled in. */
  readonly #settled: Map<LifeArea, number>;

  /** For a game that was saved, give what `kept` was then. */
  constructor(kept?: KeptWays) {
    this.#before = kept?.before;
    this.#settled = new Map(kept?.settled);
  }

  /** Everything it knows, as plain data for a save. */
  get kept(): KeptWays {
    return { ...(this.#before && { before: this.#before }), settled: [...this.#settled] };
  }

  note(day: number, habits: Habits): void {
    for (const area of LIFE_AREAS) {
      const wasBusy = (this.#before?.[area].days ?? 0) > 0;
      const { days } = habits[area];
      if (days > 0) this.#settled.delete(area);
      else if (wasBusy) this.#settled.set(area, day);
    }
    this.#before = habits;
  }

  isNew(area: LifeArea, day: number): boolean {
    const since = this.#settled.get(area);
    return since !== undefined && day - since < SAID_DAYS;
  }
}

/** The areas of daily life that are changing, or have just changed. */
export function describeChanges(
  way: Guidance['wayOfLife'],
  habits: Habits,
  day: number,
  history?: WayHistory,
): Partial<Record<LifeArea, WayChange>> {
  const entries = LIFE_AREAS.flatMap((area): [LifeArea, WayChange][] => {
    const { toward, days } = habits[area];
    // The people take in a new choice the next time they plan their day.
    if (toward !== way[area]) return [[area, { now: 'waits', daysLeft: SEASON, of: SEASON }]];
    if (days > 0) return [[area, { now: 'settling', daysLeft: days, of: SEASON }]];
    if (history?.isNew(area, day)) return [[area, { now: 'settled', daysLeft: 0, of: SEASON }]];
    return [];
  });
  return Object.fromEntries(entries);
}
