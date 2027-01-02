import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { costOf, planBuilding } from '../construction.ts';
import { fx, toNumber } from '../fx.ts';
import { hashWorld } from '../hash-world.ts';
import { roomFor, workersOf } from '../population.ts';
import { deserialize, serialize } from '../save/index.ts';
import type { Settlement } from '../settlement.ts';
import { createSettlement } from '../settlement.ts';
import { step, TICKS_PER_DAY } from '../step.ts';
import { roomOf } from '../storage.ts';
import { amountOf, createStore, putIn } from '../store.ts';
import { createWorld } from '../world.ts';
import { construct } from './construction.ts';
import { WITHOUT_AI } from './index.ts';
import { withoutDisasters } from '../test-people.ts';

const data = loadGameData(gameData);
const everything = data.technologies.map(({ id }) => id);
const stoneAge = data.technologies.filter(({ era }) => era === 'stone').map(({ id }) => id);
const kindOf = (id: string) => {
  const found = data.buildings.find((row) => row.id === id);
  if (!found) throw new Error(`no building ${id}`);
  return found;
};
const priceOf = (id: string, known: readonly string[]) =>
  costOf(kindOf(id), new Set(known), data)
    .map(({ goods, qty }) => `${toNumber(qty)} ${goods.join(' or ')}`)
    .join(', ');

/** One place with a list of things to build, and nothing else to do. */
function place(
  plans: string[],
  { builders = 5, goods = {} as Record<string, number>, known = stoneAge } = {},
) {
  const world = createWorld({ seed: 1, civilisations: 1 }, data, testMap());
  const home: Settlement = { ...createSettlement(0, 0, 45), store: 0 };
  const employ = (workers: number): void => {
    home.jobs = workers > 0 ? [{ kind: 'build', workers }] : [];
  };
  employ(builders);
  for (const id of plans) planBuilding(home, id);
  const store = createStore(0);
  for (const [good, amount] of Object.entries(goods)) putIn(store, good, fx(amount));
  world.settlements.push(home);
  world.stores.push(store);
  const [people] = world.civilisations;
  if (people) people.technologies = [...known];
  return {
    ...{ world, home, store, employ },
    held: (good: string): number => toNumber(amountOf(store, good)),
    works: () => home.sites.map(({ work }) => toNumber(work)),
    days: (count: number): void => {
      for (let i = 0; i < count; i++) construct(world, data);
    },
  };
}
const waitsFor = (...missing: string[][]) => ({ why: 'materials', missing });

describe('every building', () => {
  it.each(data.buildings.map((row) => [row.id]))('%s: exact price, exact time', (id) => {
    const goods: Record<string, number> = {};
    for (const { goods: any, qty } of costOf(kindOf(id), new Set(everything), data)) {
      goods[any[0] ?? ''] = toNumber(qty);
    }
    const { home, store, days } = place([id], { goods, builders: 1, known: everything });
    const time = toNumber(kindOf(id).days);
    days(time - 1);
    expect([home.buildings, store.goods]).toEqual([[], []]);
    days(1);
    expect([home.buildings, home.sites, store.goods]).toEqual([[id], [], []]);
  });

  it('that does not exist is refused', () => {
    const { days } = place(['castle_in_the_air']);
    expect(() => days(1)).toThrow('castle_in_the_air');
  });
});

describe('builders', () => {
  it.each([
    [1, 5],
    [2, 3],
    [3, 2],
    [5, 1],
    [40, 1],
  ])('%i of them finish a storehouse in %i days', (builders, time) => {
    const { home, days } = place(['storehouse'], { builders, goods: { wood: 20 } });
    days(time - 1);
    expect(home.buildings).toEqual([]);
    days(1);
    expect(home.buildings).toEqual(['storehouse']);
  });

  it('fit five on one building, and the others go on to the next', () => {
    const goods = { cut_stone: 150, glass: 40, wood: 20 };
    const { works, days } = place(['landmark', 'storehouse'], {
      builders: 8,
      goods,
      known: everything,
    });
    days(1);
    expect(works()).toEqual([5, 3]);
  });

  it('lose no work when a building is done in the middle of the day', () => {
    const { home, works, days } = place(['house', 'house', 'house'], { goods: { wood: 30 } });
    days(1);
    expect([home.buildings, works()]).toEqual([['house'], [2, 0]]);
    days(1);
    expect([home.buildings.length, works()]).toEqual([3, []]);
  });

  it('are faster with good tools', () => {
    const { home, works, days } = place(['landmark'], {
      known: everything,
      goods: { cut_stone: 150, glass: 40 },
    });
    home.workRate = fx(1.25);
    days(2);
    expect(works()).toEqual([12.5]);
  });

  it('take nothing from the store before somebody comes to build', () => {
    const { home, held, employ, days } = place(['house'], { builders: 0, goods: { wood: 10 } });
    days(3);
    expect([held('wood'), home.sites]).toEqual([
      10,
      [{ building: 'house', work: 0, stopped: null }],
    ]);
    employ(1);
    days(1);
    expect([held('wood'), home.sites[0]?.work]).toEqual([0, fx(1)]);
    // A building that has begun waits for them, and costs nothing more.
    employ(0);
    days(5);
    employ(2);
    days(1);
    expect(home.buildings).toEqual(['house']);
  });
});

describe('materials', () => {
  it('that are missing are named, and nothing is taken', () => {
    const { home, held, days } = place(['kiln'], {
      known: everything,
      goods: { wood: 40, bricks: 14.999 },
    });
    days(1);
    expect(home.sites[0]?.stopped).toEqual(waitsFor(['bricks']));
    expect([held('wood'), held('bricks')]).toEqual([40, 14.999]);
  });

  it('are kept for the first building, so that small ones do not hold it up for ever', () => {
    const { home, store, held, days } = place(['storehouse', 'house'], { goods: { wood: 15 } });
    days(1);
    expect(home.sites.map(({ stopped }) => stopped)).toEqual([
      waitsFor(['wood']),
      waitsFor(['wood']),
    ]);
    putIn(store, 'wood', fx(5));
    days(1);
    expect([home.buildings, held('wood')]).toEqual([['storehouse'], 0]);
  });

  it('that the first building can spare go to the next', () => {
    const goods = { wood: 45, bricks: 3 };
    const { home, held, days } = place(['kiln', 'storehouse', 'knappers_hut'], {
      goods,
      known: everything,
    });
    // Thirty wood wait for the bricks. Fifteen are left, too few for a storehouse.
    days(1);
    expect(home.sites.map(({ stopped }) => stopped?.why)).toEqual(Array(3).fill('materials'));
    const more = place(['kiln', 'storehouse'], {
      known: everything,
      goods: { wood: 50, bricks: 3 },
    });
    more.days(1);
    expect([more.home.buildings, more.held('wood')]).toEqual([['storehouse'], 30]);
    expect(held('wood')).toBe(45);
  });

  it('are mixed where any will do', () => {
    const { home, held, days } = place(['market'], {
      known: everything,
      goods: { bricks: 12, planks: 20 },
    });
    days(2);
    expect([home.buildings, held('bricks'), held('planks')]).toEqual([['market'], 2, 0]);
  });

  it('are shared by places with one store, the first place first', () => {
    const { world, home, held, days } = place(['storehouse'], { goods: { wood: 15 } });
    const second: Settlement = {
      ...{ ...createSettlement(1, 0, 46), store: 0, jobs: [{ kind: 'build', workers: 5 }] },
    };
    planBuilding(second, 'house');
    world.settlements.push(second);
    days(1);
    expect([home.buildings, second.buildings, held('wood')]).toEqual([[], [], 15]);
    home.sites = [];
    days(1);
    expect([second.buildings, held('wood')]).toEqual([['house'], 5]);
  });
});

describe('what a people knows', () => {
  it('decides what it can build', () => {
    const { world, home, held, days } = place(['farm', 'house'], {
      goods: { wood: 40 },
      known: [],
    });
    days(1);
    // The farm keeps no wood back, because more wood would not help.
    expect(home.sites).toEqual([{ building: 'farm', work: 0, stopped: { why: 'technology' } }]);
    expect([home.buildings, held('wood')]).toEqual([['house'], 30]);
    world.civilisations[0]?.technologies.push('agriculture');
    days(1);
    expect(home.buildings).toEqual(['house', 'farm']);
  });

  it('decides the price of a house: bricks from the Bronze era, once it can make them', () => {
    expect(priceOf('house', [])).toBe('10 wood');
    expect(priceOf('house', ['brickmaking'])).toBe('10 wood');
    expect(priceOf('house', ['bronze_working'])).toBe('10 wood');
    expect(priceOf('house', ['brickmaking', 'bronze_working'])).toBe('10 bricks');
    expect(priceOf('house', everything)).toBe('10 bricks');
  });

  it('does not change a price that never changes', () => {
    expect(priceOf('kiln', ['pottery'])).toBe('30 wood, 15 bricks');
    expect(priceOf('storehouse', everything)).toBe('20 wood');
  });

  it('is nothing yet for independent peoples, who can still build houses', () => {
    const { home, days } = place(['farm', 'house'], { goods: { wood: 40 } });
    home.civ = null;
    days(1);
    expect(home.buildings).toEqual(['house']);
  });
});

it('a place without a store builds nothing', () => {
  const { world, home, days } = place(['house'], { goods: { wood: 40 } });
  home.store = null;
  const before = deserialize(serialize(world));
  days(5);
  expect(world).toEqual(before);
});

it('what is being built is saved, and is part of the fingerprint', () => {
  const { world, days } = place(['storehouse', 'house'], { builders: 1, goods: { wood: 25 } });
  days(2);
  const back = deserialize(serialize(world));
  expect(back).toEqual(world);
  expect(hashWorld(back)).toBe(hashWorld(world));
  for (const home of back.settlements) home.sites = [];
  expect(hashWorld(back)).not.toBe(hashWorld(world));
});

it('a finished building helps the same day: a house gives room, and a storehouse space', () => {
  const { world, home, days } = place(['house', 'storehouse'], {
    goods: { wood: 30 },
    builders: 8,
  });
  const space = () => toNumber(roomOf(world, [home], data)('wood'));
  expect([toNumber(roomFor(home, data)), space()]).toEqual([10, 50]);
  days(1);
  expect([toNumber(roomFor(home, data)), space()]).toEqual([15, 200]);
});

/** Plays years of a village whose plan is a few plain rules, until the AI is built. */
function village(years: number, builds: boolean) {
  const { world, home } = place([], { goods: { berries: 40 }, known: [] });
  Object.assign(home, { people: fx(10), jobs: [] });
  // Berries and wood are on this land; a mild year keeps the test about houses.
  const calm = withoutDisasters(data);
  const mild = {
    ...calm,
    defaults: {
      ...calm.defaults,
      winter: {
        ...{ plantFoodMultiplier: fx(1), animalFoodMultiplier: fx(1) },
        regrowthMultiplier: fx(1),
      },
    },
  };
  const region = world.regions[45];
  if (region) region.resources = ['berries', 'wood'];
  const seen: { people: number; houses: number; room: number }[] = [];
  let hungry = 0;
  for (let day = 0; day < years * 60; day++) {
    const full = roomFor(home, data) - home.people < fx(2);
    if (builds && full && home.sites.length === 0) planBuilding(home, 'house');
    const workers = workersOf(home, data);
    const food = Math.min(workers, Math.ceil(workers * 0.6));
    const build = home.sites.length > 0 && workers - food > 1 ? 1 : 0;
    home.plan = [
      { kind: 'gather', resource: 'berries', share: fx(food) },
      { kind: 'gather', resource: 'wood', share: fx(workers - food - build) },
      { kind: 'build', share: fx(build) },
    ];
    for (let tick = 0; tick < TICKS_PER_DAY; tick++) step(world, mild, [], WITHOUT_AI);
    hungry += home.hungryDays > 0 ? 1 : 0;
    const houses = home.buildings.length;
    seen.push({ people: toNumber(home.people), houses, room: toNumber(roomFor(home, data)) });
  }
  return { seen, hungry };
}

it('a village builds houses as it grows', () => {
  const { seen, hungry } = village(6, true);
  const last = seen.at(-1);
  expect(hungry).toBe(0);
  expect(last?.people).toBeGreaterThan(40);
  expect(last?.houses).toBe(Math.ceil(((last?.people ?? 0) + 2 - 10) / 5));
  // Never far ahead of the people, and never fuller than the homes.
  expect(seen.every(({ people, room }) => people <= room && room - people < 8)).toBe(true);
  // Without building it stays ten for ever.
  expect(village(6, false).seen.at(-1)).toEqual({ people: 10, houses: 0, room: 10 });
});
