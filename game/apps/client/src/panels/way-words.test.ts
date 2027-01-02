import type { LifeChoice } from '@alive/sim';
import {
  foodDaysOf,
  fx,
  gatherersOf,
  habitsOf,
  learningOf,
  startingGuidance,
  toNumber,
  woodLimit,
} from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { FOLLOWED_FOCUS, FOLLOWED_LIFE } from '../session/followed.ts';
import { DOES, FOCUS_DOES } from './way-words.ts';

const live = (choice: LifeChoice) =>
  habitsOf({
    ...startingGuidance().wayOfLife,
    work: choice,
    food: choice,
    land: choice,
    learning: choice,
  });

describe('what the panel says people will do', () => {
  it('has words for every area that counts, and no other', () => {
    expect(Object.keys(DOES)).toEqual(FOLLOWED_LIFE);
    expect(Object.keys(FOCUS_DOES)).toEqual(FOLLOWED_FOCUS);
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

  it('says how fast people learn and work with each choice of Learning', () => {
    const speeds = ([0, 1, 2] as const).map((choice) => {
      const { research, work } = learningOf(live(choice));
      return [toNumber(research), toNumber(work)];
    });
    // A quarter slower; a tenth faster at work; half as fast again, and a tenth slower at work.
    expect(speeds).toEqual([
      [0.75, 1],
      [1, 1.1],
      [1.5, 0.9],
    ]);
  });
});
