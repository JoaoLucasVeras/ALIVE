import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { describe, expect, it } from 'vitest';
import { fx, toNumber } from '../fx.ts';
import type { LifeChoice } from '../guidance.ts';
import { startingGuidance } from '../guidance.ts';
import { foodDaysOf, gatherersOf, habitsOf, settleIn, woodLimit } from './way-of-life.ts';

const data = loadGameData(gameData);
const { wayOfLife: usual } = startingGuidance();
const live = (choice: LifeChoice) =>
  habitsOf({ ...usual, work: choice, food: choice, land: choice });

describe('the way of life', () => {
  it('means the numbers of AI_DESIGN.md, section 6', () => {
    expect([0, 1, 2].map((c) => foodDaysOf(live(c as LifeChoice)))).toEqual([fx(15), fx(8), fx(4)]);
    expect([0, 1, 2].map((c) => gatherersOf(live(c as LifeChoice)))).toEqual([
      fx(1),
      fx(0.5),
      fx(0),
    ]);
    expect([0, 1, 2].map((c) => woodLimit(live(c as LifeChoice), fx(5)))).toEqual([
      fx(5),
      fx(10),
      null,
    ]);
  });

  it.each([
    [0, 2],
    [1, 2],
    [2, 0],
  ] as const)('takes a season to settle in, a little every day: from %i to %i', (from, to) => {
    const habits = live(from);
    const way = { ...usual, food: to };
    const days = Array.from({ length: 16 }, () => {
      settleIn(habits, way, data);
      return toNumber(habits.food.now);
    });
    const towards = Math.sign(to - from);
    days.slice(0, 15).forEach((now, i) => {
      expect((now - (days[i - 1] ?? from)) * towards).toBeGreaterThan(0);
    });
    expect(days[13]).not.toBe(to);
    expect(days.slice(14)).toEqual([to, to]);
    expect(habits.food).toEqual({ now: fx(to), toward: to, days: 0 });
  });

  it('turns round halfway when the choice changes again', () => {
    const habits = live(0);
    for (let i = 0; i < 7; i++) settleIn(habits, { ...usual, food: 2 }, data);
    const halfway = habits.food.now;
    for (let i = 0; i < 15; i++) settleIn(habits, { ...usual, food: 0 }, data);
    expect(halfway).toBeGreaterThan(fx(0.9));
    expect(habits.food.now).toBe(fx(0));
  });

  it('lets more and more wood be cut on the way to no limit', () => {
    const habits = live(1);
    const limits = Array.from({ length: 15 }, () => {
      settleIn(habits, { ...usual, land: 2 }, data);
      return woodLimit(habits, fx(5)) ?? Infinity;
    });
    expect(limits.every((limit, i) => i === 0 || limit > (limits[i - 1] ?? 0))).toBe(true);
    expect(limits.at(-1)).toBe(Infinity);
  });
});
