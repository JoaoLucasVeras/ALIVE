import type { LifeChoice } from '@alive/sim';
import {
  foodDaysOf,
  fx,
  gatherersOf,
  habitsOf,
  startingGuidance,
  toNumber,
  woodLimit,
} from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { FOLLOWED_LIFE } from '../session/followed.ts';
import { DOES } from './way-words.ts';

const live = (choice: LifeChoice) =>
  habitsOf({ ...startingGuidance().wayOfLife, work: choice, food: choice, land: choice });

describe('what the panel says people will do', () => {
  it('has words for every area that counts, and no other', () => {
    expect(Object.keys(DOES)).toEqual(FOLLOWED_LIFE);
  });

  it.each([0, 1, 2] as const)('says what the simulation does for choice %i', (choice) => {
    const habits = live(choice);
    expect(DOES.food?.[choice]).toContain(`for ${toNumber(foodDaysOf(habits))} days`);
    const share = toNumber(gatherersOf(habits));
    expect(/gather food/.test(DOES.work?.[choice] ?? '')).toBe(share > 0);
    expect(/build/.test(DOES.work?.[choice] ?? '')).toBe(share < 1);
    const limit = woodLimit(habits, fx(5));
    const words = { 5: 'no more wood than', 10: 'at most twice' }[
      limit === null ? 0 : toNumber(limit)
    ];
    expect(DOES.land?.[choice]).toContain(words ?? 'as much wood as they want');
  });
});
