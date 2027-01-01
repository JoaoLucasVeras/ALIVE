import { loadGameData, withFoodSetting } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { fx } from '../fx.ts';
import type { Settlement } from '../settlement.ts';
import { createSettlement } from '../settlement.ts';
import { createStore, putIn } from '../store.ts';
import type { World } from '../world.ts';
import { createWorld } from '../world.ts';
import { eat } from './eating.ts';

const data = loadGameData(gameData);

/** Places of ten people, who eat 4 a day each, around one store. */
function table(food: Record<string, number>, places = 1): World {
  const world = createWorld({ seed: 1, civilisations: 3 }, data, testMap());
  const store = createStore(0);
  for (const [good, amount] of Object.entries(food)) putIn(store, good, fx(amount));
  world.stores.push(store);
  for (let id = 0; id < places; id++) {
    world.settlements.push({ ...createSettlement(id, 0, 45 + id), people: fx(10), store: 0 });
  }
  return world;
}
const home = (world: World, id = 0): Settlement => {
  const found = world.settlements[id];
  if (!found) throw new Error('no such place');
  return found;
};
const left = (world: World): Record<string, number> =>
  Object.fromEntries((world.stores[0]?.goods ?? []).map(({ good, amount }) => [good, amount]));

describe('eating', () => {
  it('takes 0.4 for each person, and leaves what is no food', () => {
    const world = table({ berries: 10, wood: 5 });
    eat(world, data);
    expect(left(world)).toEqual({ berries: 6000, wood: 5000 });
    expect(home(world)).toMatchObject({ foodGroups: ['extras'], hungryDays: 0 });
  });

  it.each([
    ['eat_less', 6],
    ['eat_half', 5],
    ['gather_more', 0],
  ])('takes what the food setting %s says', (setting, rest) => {
    const world = table({ berries: 10 });
    eat(world, withFoodSetting(data, setting));
    expect(left(world)).toEqual(rest ? { berries: fx(rest) } : {});
  });

  it('eats evenly from as many groups as can give their part', () => {
    const world = table({ berries: 10, fish: 10, wild_grain: 10 });
    eat(world, data);
    expect(home(world).foodGroups).toEqual(['staple', 'protein', 'extras']);
    expect(Object.values(left(world)).reduce((a, b) => a + b, 0)).toBe(26_000);
    for (const amount of Object.values(left(world)))
      expect(Math.abs(amount - 8667)).toBeLessThan(3);
  });

  it('does not count a group with only a crumb, and does not waste it either', () => {
    const world = table({ berries: 10, fish: 0.5 });
    eat(world, data);
    expect(home(world).foodGroups).toEqual(['extras']);
    expect(left(world)).toEqual({ berries: 6000, fish: 500 });
  });

  it('puts small rests together, which counts as one group', () => {
    const world = table({ berries: 1.9, fish: 1.2, wild_grain: 1 });
    eat(world, data);
    expect(home(world)).toMatchObject({ foodGroups: ['extras'], hungryDays: 0 });
    expect(left(world)).toEqual({ wild_grain: 100 });
  });

  it('eats first what spoils first', () => {
    const world = table({ grain: 10, bread: 3 });
    eat(world, data);
    expect(left(world)).toEqual({ grain: 9000 });
  });

  it('counts the days without enough, and eats what there is', () => {
    const world = table({ berries: 3.999 });
    eat(world, data);
    expect(left(world)).toEqual({});
    expect(home(world)).toMatchObject({ foodGroups: [], hungryDays: 1 });
    eat(world, data);
    expect(home(world).hungryDays).toBe(2);
    const [store] = world.stores;
    if (store) putIn(store, 'fish', fx(4));
    eat(world, data);
    expect(home(world)).toMatchObject({ foodGroups: ['protein'], hungryDays: 0 });
  });

  it('treats places that share a store alike, whichever comes first', () => {
    const enough = table({ berries: 8 }, 2);
    eat(enough, data);
    expect(enough.settlements.map(({ hungryDays }) => hungryDays)).toEqual([0, 0]);
    const short = table({ berries: 7 }, 2);
    eat(short, data);
    expect(short.settlements.map(({ hungryDays }) => hungryDays)).toEqual([1, 1]);
  });

  it('leaves a place without a store alone, and one with nobody in it', () => {
    const world = table({ berries: 10 }, 2);
    home(world, 0).store = null;
    home(world, 1).people = fx(0);
    eat(world, data);
    expect(left(world)).toEqual({ berries: 10_000 });
    expect(world.settlements.map(({ hungryDays }) => hungryDays)).toEqual([0, 0]);
  });
});
