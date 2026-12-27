import { loadGameData, withFoodSetting } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { takeFrom } from './deposit.ts';
import { fx } from './fx.ts';
import { yieldOn } from './gathering.ts';
import { dayOf, isWinter } from './season.ts';
import { step, TICKS_PER_DAY } from './step.ts';
import { createWorld } from './world.ts';

const data = loadGameData(gameData);
const [SUMMER, WINTER] = [20, 50];
const yields = (id: string, design = data): (number | null)[] => {
  const resource = data.resources.find((row) => row.id === id);
  if (!resource) throw new Error(`no ${id}`);
  return [SUMMER, WINTER].map((day) => yieldOn(day, resource, design));
};

describe('winter', () => {
  it('is the last 15 days of every year', () => {
    const days = Array.from({ length: 120 }, (_, day) => day).filter((day) => isWinter(day, data));
    expect(days).toHaveLength(30);
    expect([days[0], days[14], days[15], days[29]]).toEqual([45, 59, 105, 119]);
    expect(dayOf({ tick: 45 * TICKS_PER_DAY - 1 })).toBe(44);
  });

  it('leaves a quarter of plants and half of animals, and all other work as it is', () => {
    expect(yields('berries')).toEqual([1200, 300]);
    expect(yields('grain')).toEqual([2000, 500]);
    expect(yields('fish')).toEqual([1000, 500]);
    expect(yields('game')).toEqual([800, 400]);
    for (const id of ['wood', 'stone', 'clay']) expect(yields(id)[1]).toBe(yields(id)[0]);
    expect(yields('amber')).toEqual([null, null]);
  });

  it('counts on top of the food setting, which leaves other work alone', () => {
    const more = withFoodSetting(data, 'gather_more');
    expect(yields('berries', more)).toEqual([3000, 750]);
    expect(yields('wood', more)).toEqual([1000, 1000]);
    expect(() => withFoodSetting(data, 'feast')).toThrow('feast');
  });

  it('lets forests, game and fish grow back half as fast', () => {
    const world = createWorld({ seed: 1, civilisations: 3 }, data, testMap());
    const forest = world.deposits.find(({ resource }) => resource === 'wood');
    if (!forest) throw new Error('no forest');
    takeFrom(forest, forest.size);
    const after = (day: number): number => {
      while (world.tick < day * TICKS_PER_DAY) step(world, data);
      return forest.left;
    };
    expect(after(45)).toBe(fx(45 * 5));
    expect(after(60)).toBe(fx(45 * 5 + 15 * 2.5));
    expect(after(61)).toBe(fx(45 * 5 + 15 * 2.5 + 5));
  });
});
