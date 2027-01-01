import type { GameData } from '@alive/data';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import type { Fx } from '../fx.ts';
import { fx, toNumber } from '../fx.ts';
import { roomFor, workersOf } from '../population.ts';
import type { Settlement } from '../settlement.ts';
import { createSettlement } from '../settlement.ts';
import { step, TICKS_PER_DAY } from '../step.ts';
import { createStore, putIn } from '../store.ts';
import type { World } from '../world.ts';
import { createWorld } from '../world.ts';
import { SYSTEMS } from './index.ts';

const data = loadGameData(gameData);
const rules = data.defaults.people;

function camp({ people = 10, houses = 0, food = {} as Record<string, number> } = {}) {
  const world = createWorld({ seed: 1, civilisations: 3 }, data, testMap());
  const store = createStore(0);
  for (const [good, amount] of Object.entries(food)) putIn(store, good, fx(amount));
  world.stores.push(store);
  const home: Settlement = {
    ...createSettlement(0, 0, 45),
    ...{ people: fx(people), store: 0, buildings: Array.from({ length: houses }, () => 'house') },
  };
  world.settlements.push(home);
  return { world, home };
}
/** Only eating and people, so that long games are quick. */
const daily = SYSTEMS.filter(({ name }) => ['eating', 'population'].includes(name));
function days(world: World, count: number, design: GameData = data): void {
  for (let i = 0; i < count * TICKS_PER_DAY; i++) step(world, design, [], daily);
}
const plenty = { berries: 1_000_000 };

describe('births', () => {
  it('a fed and housed camp of 10 is a village of 50 in about 5 years', () => {
    const { world, home } = camp({ houses: 20, food: plenty });
    let day = 0;
    for (; home.people < fx(50); day++) days(world, 1);
    expect(day / data.defaults.time.daysPerYear).toBeGreaterThan(5);
    expect(day / data.defaults.time.daysPerYear).toBeLessThan(5.7);
  });

  it.each([
    [1, { berries: 900 }, 50],
    [2, { berries: 900, fish: 900 }, 57],
    [3, { berries: 900, fish: 900, wild_grain: 900 }, 65],
  ])('%i food groups: a camp of 10 grows by the right part in a day', (_groups, food, born) => {
    const { world, home } = camp({ houses: 5, food });
    days(world, 1);
    expect(home.people - fx(10)).toBe(born);
  });

  it('stop when the homes are full: ten in the tents, and five for each house', () => {
    for (const [houses, room] of [
      [0, 10],
      [1, 15],
      [2, 20],
    ] as const) {
      const { world, home } = camp({ houses, food: plenty });
      expect(roomFor(home, data)).toBe(fx(room));
      days(world, 300);
      expect(home.people).toBe(fx(room));
    }
  });

  it('a place with more people than homes keeps them', () => {
    const { world, home } = camp({ people: 18, houses: 1, food: plenty });
    days(world, 30);
    expect(home.people).toBe(fx(18));
  });
});

describe('hunger', () => {
  it('stops births at once, and takes people from the sixth hungry day on', () => {
    const { world, home } = camp({ people: 30, houses: 10 });
    days(world, rules.hungryDaysBeforeLoss);
    expect(home.people).toBe(fx(30));
    days(world, 1);
    expect(home.people).toBe(fx(29.7));
    days(world, 9);
    expect(toNumber(home.people)).toBeCloseTo(30 * 0.99 ** 10, 1);
  });

  it('is over with one full meal, and then the camp grows again', () => {
    const { world, home } = camp({ people: 30, houses: 10 });
    days(world, 12);
    const least: Fx = home.people;
    const [store] = world.stores;
    if (store) putIn(store, 'berries', fx(1000));
    days(world, 1);
    expect(home.hungryDays).toBe(0);
    expect(home.people).toBeGreaterThan(least);
  });

  it('without end leaves an empty place, never less than nobody', () => {
    const { world, home } = camp();
    days(world, 400);
    expect(home).toMatchObject({ people: 0, hungryDays: 0, foodGroups: [] });
    expect(world.settlements).toHaveLength(1);
  });

  it('does not reach a place without a store, which neither grows nor starves', () => {
    const { world, home } = camp({ houses: 5 });
    home.store = null;
    days(world, 100);
    expect(home.people).toBe(fx(10));
  });
});

it.each([
  [10, 6],
  [11.999, 6],
  [50, 30],
  [1, 0],
  [0, 0],
])('of %d people, %i work', (people, workers) => {
  expect(workersOf(camp({ people }).home, data)).toBe(workers);
});
