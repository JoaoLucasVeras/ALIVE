import { LIFE_AREAS, LIFE_CHOICES } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import type { WayOfLife } from './camp-life.ts';
import { MIDDLE_WAY, placeOf, propsOf, seatOf, visitorsOf } from './camp-life.ts';

const PEOPLE = Array.from({ length: 10 }, (_, i) => i);
/** What the camp looks like: things, strangers, and everybody's place during one minute. */
const looks = (way: WayOfLife): string =>
  JSON.stringify([
    propsOf(way),
    visitorsOf(way),
    [0, 20, 40, 60].map((time) => PEOPLE.map((person) => placeOf(person, time, way))),
  ]);
const count = (way: Partial<WayOfLife>, name: string): number =>
  propsOf({ ...MIDDLE_WAY, ...way }).filter((prop) => prop.name === name).length;

describe('the camp', () => {
  // A torch or a basket in the trader's hand is the only difference between two ways to treat neighbours.
  it('looks different for every choice in every other area', () => {
    for (const area of LIFE_AREAS) {
      const seen = LIFE_CHOICES.map((choice) => looks({ ...MIDDLE_WAY, [area]: choice }));
      expect(new Set(seen).size, area).toBe(area === 'neighbours' ? 2 : 3);
    }
  });

  it('shows what each choice brings, as in the mockup', () => {
    expect([0, 1, 2].map((food) => count({ food: food as 0 | 1 | 2 }, 'basket'))).toEqual([
      6, 3, 1,
    ]);
    expect([0, 1, 2].map((land) => count({ land: land as 0 | 1 | 2 }, 'stump'))).toEqual([0, 1, 4]);
    expect([count({ newcomers: 1 }, 'fencePost'), count({ newcomers: 2 }, 'fencePost')]).toEqual([
      0, 26,
    ]);
    expect(LIFE_CHOICES.map((newcomers) => visitorsOf({ ...MIDDLE_WAY, newcomers }))).toEqual([
      3, 1, 0,
    ]);
    expect(count({ work: 2 }, 'smallHouse')).toBe(2);
  });

  it('keeps everybody close to the fire, whatever they do', () => {
    for (const area of LIFE_AREAS)
      for (const choice of LIFE_CHOICES)
        for (const person of PEOPLE)
          for (let time = 0; time < 60; time += 5) {
            const [x, y] = placeOf(person, time, { ...MIDDLE_WAY, [area]: choice });
            expect(Math.hypot(x, y)).toBeLessThan(100);
          }
  });

  it('has ten different places around the fire', () => {
    expect(new Set(PEOPLE.map((person) => seatOf(person).join())).size).toBe(10);
  });
});
