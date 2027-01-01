import type { Guidance, LifeChoice } from '@alive/sim';
import { habitsOf, settleIn, startingGuidance } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { DESIGN } from './design-data.ts';
import { describeChanges, WayHistory } from './way-changes.ts';

function people() {
  const way: Guidance['wayOfLife'] = startingGuidance().wayOfLife;
  const habits = habitsOf(way);
  const history = new WayHistory();
  let day = 0;
  const now = () => {
    history.note(day, structuredClone(habits));
    return describeChanges(way, habits, day, history);
  };
  const night = (nights = 1) => {
    for (let i = 0; i < nights; i++) {
      now();
      settleIn(habits, way, DESIGN);
      day += 1;
      now();
    }
  };
  const eat = (choice: LifeChoice) => void (way.food = choice);
  return { now, night, eat };
}

describe('changes in the way of life', () => {
  it('tells nothing while nothing changes', () => {
    const { now, night } = people();
    night(20);
    expect(now()).toEqual({});
  });

  it('waits for the morning, settles in over a season, says so for three days and is quiet', () => {
    const { now, night, eat } = people();
    eat(0);
    expect(now()).toEqual({ food: { now: 'waits', daysLeft: 15, of: 15 } });
    night();
    expect(now()).toEqual({ food: { now: 'settling', daysLeft: 14, of: 15 } });
    night(13);
    expect(now()).toEqual({ food: { now: 'settling', daysLeft: 1, of: 15 } });
    night();
    expect(now()).toEqual({ food: { now: 'settled', daysLeft: 0, of: 15 } });
    night(2);
    expect(now().food?.now).toBe('settled');
    night();
    expect(now()).toEqual({});
  });

  it('says nothing of a choice that was taken back before the morning', () => {
    const { now, eat } = people();
    eat(2);
    eat(1);
    expect(now()).toEqual({});
  });

  it('starts again when the choice changes halfway or just after it settled in', () => {
    const { now, night, eat } = people();
    eat(0);
    night(7);
    eat(2);
    expect(now().food).toMatchObject({ now: 'waits', daysLeft: 15 });
    night(15);
    expect(now().food?.now).toBe('settled');
    eat(1);
    expect(now().food?.now).toBe('waits');
  });
});
