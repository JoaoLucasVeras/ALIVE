import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { isWater, testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { createCivilisation } from './civilisation.ts';
import type { Deposit } from './deposit.ts';
import { canFind, depositsIn, regrowth, takeFrom } from './deposit.ts';
import { farm } from './farmland.ts';
import type { Fx } from './fx.ts';
import { add, div, fx, mul, sub, toNumber } from './fx.ts';
import { hashWorld } from './hash-world.ts';
import { step, TICKS_PER_DAY } from './step.ts';
import { withoutDisasters } from './test-people.ts';
import type { World } from './world.ts';
import { createWorld } from './world.ts';

const data = loadGameData(gameData);
const calm = withoutDisasters(data);
/** Winter, when less grows back, has its own tests, and so have droughts and floods. */
const noWinter = {
  ...calm,
  defaults: { ...calm.defaults, winter: { ...data.defaults.winter, regrowthMultiplier: fx(1) } },
};
const newWorld = (seed = 1): World => createWorld({ seed, civilisations: 3 }, data, testMap());
const generated = (seed: number): World =>
  createWorld({ seed, civilisations: 3, size: 'small' }, data);

function day(world: World, days = 1): void {
  for (let i = 0; i < days * TICKS_PER_DAY; i++) step(world, noWinter);
}

/** The first deposit of a resource, on a map that has every kind. */
function first(world: World, resource: string): Deposit {
  const found = world.deposits.find((deposit) => deposit.resource === resource);
  if (!found) throw new RangeError(`No ${resource} here`);
  return found;
}

/** Every day the same amount is wanted, before nature grows it back. Returns what is left. */
function workedFor(resource: string, wanted: Fx, days: number): number {
  const world = generated(1);
  const deposit = first(world, resource);
  for (let i = 0; i < days; i++) {
    takeFrom(deposit, wanted);
    day(world);
  }
  return toNumber(deposit.left);
}

describe('the deposits of a new world', () => {
  it('are one for each thing that can run down, all full', () => {
    for (const world of [newWorld(), generated(3)]) {
      const kinds = new Set(data.deposits.flatMap(({ resources }) => resources));
      const expected = world.regions.flatMap(({ id, resources }) =>
        resources.filter((resource) => kinds.has(resource)).map((resource) => [id, resource]),
      );
      expect(world.deposits.map(({ region, resource }) => [region, resource])).toEqual(expected);
      world.deposits.forEach(({ id, left, size }, index) => {
        expect(id).toBe(index);
        expect(left).toBe(size);
      });
    }
  });

  it('are as large as the design says', () => {
    const sizes = new Map<string, number[]>();
    for (const { resource, size } of [1, 2, 3, 4].flatMap((seed) => generated(seed).deposits)) {
      sizes.set(resource, [...(sizes.get(resource) ?? []), toNumber(size)]);
    }
    const same = {
      wood: 1000,
      game: 400,
      fish: 400,
      stone: 2000,
      tin_ore: 600,
      coal: 3000,
      oil: 3000,
    };
    for (const [resource, size] of Object.entries(same)) {
      expect([resource, [...new Set(sizes.get(resource))]]).toEqual([resource, [size]]);
    }
    for (const resource of ['copper_ore', 'iron_ore', 'gold']) {
      const veins = sizes.get(resource) ?? [];
      expect(veins.every((size) => Number.isInteger(size) && size >= 600 && size <= 1500)).toBe(
        true,
      );
      expect(new Set(veins).size).toBeGreaterThan(1);
    }
    expect([...sizes.keys()].sort()).toEqual(data.deposits.flatMap((d) => d.resources).sort());
  });

  it('are not there for what never runs out, such as clay', () => {
    const world = generated(1);
    expect(world.regions.some(({ resources }) => resources.includes('clay'))).toBe(true);
    expect(world.deposits.some(({ resource }) => resource === 'clay')).toBe(false);
  });

  it('come from the seed alone', () => {
    const veins = (seed: number) => generated(seed).deposits;
    expect(veins(5)).toEqual(veins(5));
    expect(hashWorld(generated(5))).toBe(hashWorld(generated(5)));
  });

  it('are found by region', () => {
    const world = generated(2);
    for (const { id } of world.regions) {
      expect(depositsIn(world, id)).toEqual(world.deposits.filter(({ region }) => region === id));
    }
    expect(depositsIn(world, world.regions.length)).toEqual([]);
    expect(depositsIn({ deposits: [] }, 0)).toEqual([]);
  });
});

describe('taking from a deposit', () => {
  it('gives what was asked, until it runs dry', () => {
    const quarry = first(newWorld(), 'stone');
    expect(takeFrom(quarry, fx(1999.5))).toBe(fx(1999.5));
    expect(takeFrom(quarry, fx(3))).toBe(fx(0.5));
    expect(takeFrom(quarry, fx(3))).toBe(fx(0));
    expect(quarry.left).toBe(fx(0));
  });

  it('refuses to put things back', () => {
    expect(() => takeFrom(first(newWorld(), 'stone'), fx(-1))).toThrow(RangeError);
  });

  it('changes the fingerprint, and survives saving', () => {
    const world = newWorld();
    const before = hashWorld(world);
    takeFrom(first(world, 'wood'), fx(0.001));
    expect(hashWorld(world)).not.toBe(before);
    expect(hashWorld(JSON.parse(JSON.stringify(world)) as World)).toBe(hashWorld(world));
  });
});

describe('living deposits grow back', () => {
  it.each([
    ['wood', 5, 5],
    ['game', 4, 5],
    ['fish', 6, 6],
  ])('%s gives %d a day for ever, the work of %i people', (resource, daily, workers) => {
    const kind = data.deposits.find(({ resources }) => resources.includes(resource));
    const each = data.resources.find(({ id }) => id === resource)?.perWorkerPerDay;
    if (!kind || !each) throw new Error(`No numbers for ${resource}`);
    expect(regrowth(kind.size.max, kind)).toBe(fx(daily));
    expect(div(fx(daily), each)).toBe(fx(workers));

    const full = toNumber(kind.size.max);
    expect(workedFor(resource, fx(daily), 120)).toBe(full);
    // One worker more, and it shrinks by that worker's share every day.
    const more = mul(each, fx(workers + 1));
    expect(workedFor(resource, more, 120)).toBeCloseTo(full - 120 * toNumber(each), 3);
  });

  it('a forest cut much faster than it regrows is soon bare, and gives only what grew', () => {
    expect(workedFor('wood', fx(20), 80)).toBe(5);
  });

  it('a bare forest comes back in 200 days, and never grows past its size', () => {
    const world = newWorld();
    const forest = first(world, 'wood');
    takeFrom(forest, forest.size);
    day(world, 199);
    expect(forest.left).toBe(fx(995));
    day(world, 1);
    expect(forest.left).toBe(fx(1000));
    day(world, 5);
    expect(forest.left).toBe(fx(1000));
  });

  it('the last bit is not more than what is missing', () => {
    const world = newWorld();
    const forest = first(world, 'wood');
    takeFrom(forest, fx(1.25));
    day(world);
    expect(forest.left).toBe(forest.size);
  });
});

it.each(['stone', 'copper_ore', 'iron_ore', 'gold', 'tin_ore', 'coal', 'oil'])(
  '%s never grows back',
  (resource) => {
    const seed = [1, 2, 3, 4].find((s) =>
      generated(s).deposits.some((deposit) => deposit.resource === resource),
    );
    const world = generated(seed ?? 1);
    const deposit = first(world, resource);
    takeFrom(deposit, fx(10));
    day(world, 60);
    expect(deposit.left).toBe(sub(deposit.size, fx(10)));
    takeFrom(deposit, deposit.left);
    day(world, 60);
    expect(deposit.left).toBe(0);
  },
);

describe('farmland', () => {
  /** Farms the region for some days, then lets it rest. */
  function fertilityAfter(farmed: number, rested: number, steady = false): number {
    const world = newWorld();
    const field = world.regions[44];
    if (!field) throw new RangeError('No field');
    for (let i = 0; i < farmed; i++) {
      farm(field, data, steady);
      day(world);
    }
    day(world, rested);
    return toNumber(field.fertility);
  }

  it('begins full on land, and water has none', () => {
    for (const region of generated(1).regions) {
      expect(region.fertility).toBe(isWater(region) ? 0 : fx(1));
      expect(region.farmed).toBe(false);
    }
  });

  it('loses 0.1% for each day it is farmed, down to nothing', () => {
    expect(fertilityAfter(1, 0)).toBe(0.999);
    expect(fertilityAfter(60, 0)).toBe(0.94);
    expect(fertilityAfter(1005, 0)).toBe(0);
  });

  it('wins back 0.1% for each day of rest, up to full', () => {
    expect(fertilityAfter(60, 30)).toBe(0.97);
    expect(fertilityAfter(60, 60)).toBe(1);
    expect(fertilityAfter(60, 90)).toBe(1);
  });

  it('stays the same when crops rotate', () => {
    expect(fertilityAfter(60, 0, true)).toBe(1);
  });

  it('tires once a day, however many fields a region has', () => {
    const field = newWorld().regions[44];
    if (!field) throw new RangeError('No field');
    farm(field, data);
    farm(field, data);
    expect(field.fertility).toBe(fx(0.999));
  });

  it('cannot be water', () => {
    const sea = newWorld().regions[0];
    if (!sea) throw new RangeError('No sea');
    expect(() => farm(sea, data)).toThrow('is water');
  });
});

describe('what a people can find', () => {
  const knowing = (...technologies: string[]) => ({ ...createCivilisation(0), technologies });

  it('leaves ore, coal and oil hidden until the right technology is known', () => {
    const hidden = {
      ...{ copper_ore: 'prospecting', gold: 'prospecting', iron_ore: 'prospecting' },
      ...{ tin_ore: 'prospecting', coal: 'geology', oil: 'oil_drilling' },
    };
    const all = data.resources.map(({ id }) => id);
    const seen = (civ: ReturnType<typeof knowing>) => all.filter((id) => canFind(civ, id, data));
    expect(all.filter((id) => !seen(knowing()).includes(id))).toEqual(Object.keys(hidden).sort());
    for (const technology of new Set(Object.values(hidden))) {
      const now = Object.entries(hidden).filter(([, by]) => by === technology);
      const fresh = seen(knowing(technology)).filter((id) => !seen(knowing()).includes(id));
      expect(fresh).toEqual(now.map(([id]) => id).sort());
    }
  });
});

it('a day of work and growth adds up', () => {
  const world = newWorld();
  const [forest, quarry] = [first(world, 'wood'), first(world, 'stone')];
  const taken = [takeFrom(forest, fx(12)), takeFrom(quarry, fx(12))];
  day(world);
  expect(add(forest.left, taken[0] ?? fx(0))).toBe(fx(1005));
  expect(add(quarry.left, taken[1] ?? fx(0))).toBe(fx(2000));
});
