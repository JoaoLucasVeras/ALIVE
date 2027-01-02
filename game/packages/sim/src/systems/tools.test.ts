import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import type { Fx } from '../fx.ts';
import { fx } from '../fx.ts';
import { hashWorld } from '../hash-world.ts';
import { deserialize, serialize } from '../save/index.ts';
import { createSettlement } from '../settlement.ts';
import { TICKS_PER_DAY } from '../step.ts';
import { amountOf, createStore, putIn } from '../store.ts';
import { livesByElders } from '../test-people.ts';
import { createWorld } from '../world.ts';
import { handOutTools } from './tools.ts';

const data = loadGameData(gameData);
const TIERS = data.tools.flatMap(({ good, lifetimeDays, workMultiplier }) =>
  good === null || lifetimeDays === null
    ? []
    : [{ good, days: lifetimeDays / 1000, workMultiplier }],
);

/** Places that share one store, with so many workers each. */
function places(workers: number[], tools: Record<string, Fx> = {}) {
  const world = createWorld({ seed: 1, civilisations: 1 }, data, testMap());
  livesByElders(world);
  const store = createStore(0);
  for (const [good, amount] of Object.entries(tools)) putIn(store, good, amount);
  world.stores.push(store);
  workers.forEach((count, id) => {
    world.settlements.push({
      ...createSettlement(id, 0, 45 + id),
      store: 0,
      jobs: count > 0 ? [{ kind: 'haul', workers: count }] : [],
    });
  });
  const pass = (days = 1): void => {
    for (let i = 0; i < days; i++) {
      handOutTools(world, data);
      world.tick += TICKS_PER_DAY;
    }
  };
  const rates = (): Fx[] => world.settlements.map(({ workRate }) => workRate);
  return { world, store, pass, rates, held: (good: string) => amountOf(store, good) };
}

describe('a tool', () => {
  it('has six kinds, from flint to electronics', () => {
    expect(TIERS.map(({ days }) => days)).toEqual([30, 45, 60, 90, 120, 180]);
  });

  it.each(TIERS)(
    'of $good lasts one worker exactly $days days',
    ({ good, days, workMultiplier }) => {
      const { pass, rates, held } = places([1], { [good]: fx(1) });
      pass(days - 1);
      expect(held(good)).toBeGreaterThan(0);
      pass();
      expect([held(good), rates()]).toEqual([0, [workMultiplier]]);
      pass();
      expect(rates()).toEqual([fx(1)]);
    },
  );

  it.each(TIERS)(
    'of $good: seven for seven workers last as long, from any day',
    ({ good, days }) => {
      const { world, pass, held } = places([7], { [good]: fx(10) });
      world.tick = 13 * TICKS_PER_DAY;
      pass(days);
      expect(held(good)).toBe(fx(3));
    },
  );
});

describe('handing out tools', () => {
  it('leaves people without tools, or without work, at the usual pace', () => {
    const none = places([6]);
    none.pass();
    expect(none.rates()).toEqual([fx(1)]);
    const idle = places([0], { flint_tools: fx(5) });
    idle.pass(10);
    expect([idle.rates(), idle.held('flint_tools')]).toEqual([[fx(1)], fx(5)]);
  });

  it('speeds up part of the work when there are too few', () => {
    // Six workers wear out 0.2 a day.
    const { pass, rates, held } = places([6], { flint_tools: fx(0.05) });
    pass();
    expect([rates(), held('flint_tools')]).toEqual([[fx(1.062)], 0]);
  });

  it('uses the best first, and the next for whoever is left', () => {
    // Nine workers wear out 0.2 bronze a day, or 0.3 flint.
    const both = { bronze_tools: fx(0.3), flint_tools: fx(5) };
    const { pass, rates, held } = places([9], both);
    pass();
    expect([rates(), held('flint_tools')]).toEqual([[fx(1.5)], fx(5)]);
    pass();
    expect(rates()).toEqual([fx(1.375)]);
    expect([held('bronze_tools'), held('flint_tools')]).toEqual([0, fx(4.85)]);
    pass();
    expect(rates()).toEqual([fx(1.25)]);
  });

  it('gives places that share a store the same rate', () => {
    const { pass, rates, held } = places([6, 24], { flint_tools: fx(0.5) });
    pass();
    expect([rates(), held('flint_tools')]).toEqual([[fx(1.125), fx(1.125)], 0]);
  });

  it('forgets the rate of the day before when a place loses its store', () => {
    const { world, pass, rates } = places([6], { flint_tools: fx(5) });
    pass();
    for (const home of world.settlements) home.store = null;
    pass();
    expect(rates()).toEqual([fx(1)]);
  });
});

it('the rate is part of the saved world and its fingerprint', () => {
  const { world, pass } = places([6], { flint_tools: fx(5) });
  pass();
  const back = deserialize(serialize(world));
  expect(back.settlements[0]?.workRate).toBe(fx(1.25));
  for (const home of back.settlements) home.workRate = fx(1);
  expect(hashWorld(back)).not.toBe(hashWorld(world));
});
