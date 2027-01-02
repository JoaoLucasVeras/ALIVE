import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { describe, expect, it } from 'vitest';
import { planBuilding } from '../construction.ts';
import type { Fx } from '../fx.ts';
import { add, fx, mul, sub } from '../fx.ts';
import { hashWorld } from '../hash-world.ts';
import type { LifeChoice } from '../guidance.ts';
import { deserialize, serialize } from '../save/index.ts';
import { startGame } from '../start-game.ts';
import { step, TICKS_PER_DAY } from '../step.ts';
import { openStore } from '../storage.ts';
import { amountOf, putIn } from '../store.ts';
import type { World } from '../world.ts';
import { planDay } from './plan-day.ts';
import type { Reason } from './reason.ts';

const data = loadGameData(gameData);
const FOODS = [...data.resources, ...data.goods].filter(({ food }) => food).map(({ id }) => id);

/** A new game with one people, and what its camp holds. */
function begin(
  goods: Record<string, number> = {},
  { seed = 3, people = 10, way = 1 as LifeChoice, buildings = [] as string[] } = {},
) {
  const life = { work: way, food: way, land: way };
  const settings = {
    seed,
    civilisations: 1,
    size: 'small',
    openings: [{ wayOfLife: life }],
  } as const;
  const world = startGame(settings, data);
  const [home] = world.settlements;
  const [civ] = world.civilisations;
  if (!home || !civ) throw new Error('no camp');
  home.people = fx(people);
  home.buildings = buildings;
  const store = openStore(world, home);
  for (const [good, amount] of Object.entries(goods)) putIn(store, good, fx(amount));
  const plan = () => planDay(world, civ, data);
  const on = (job: string): number => {
    const row = home.plan.find((each) =>
      each.kind === 'gather'
        ? each.resource === job
        : each.kind === 'craft'
          ? each.recipe === job
          : each.kind === job,
    );
    return (row?.share ?? 0) / 1000;
  };
  const why = (goal: Reason['goal']) => home.reasons.find((row) => row.goal === goal);
  const workers = () => home.plan.reduce((sum, { share }) => sum + share / 1000, 0);
  return { world, home, civ, store, plan, on, why, workers };
}
const winter = (world: World, day = 0): void => void (world.tick = (45 + day) * TICKS_PER_DAY);

describe('on the way to a village', () => {
  const ready = {
    people: 50,
    buildings: ['storehouse', ...Array.from({ length: 9 }, () => 'house')],
  };

  it('everybody saves food for a season once nothing else is missing', () => {
    // Food for 10 days, which is more than the 4 that these people want otherwise.
    const { plan, why } = begin({ wild_grain: 200, flint_tools: 50 }, { ...ready, way: 2 });
    plan();
    expect(why('food')).toMatchObject({ cause: 'growing', days: fx(10) });
    expect(why('food')?.workers).toBeGreaterThan(0);
  });

  it.each([
    ['too few people', { ...ready, people: 49 }],
    ['no storehouse', { ...ready, buildings: ready.buildings.slice(1) }],
  ])('but not with %s', (_, place) => {
    const { plan, why } = begin({ berries: 50, game: 50, wild_grain: 100 }, { ...place, way: 2 });
    plan();
    expect(why('food')?.cause).not.toBe('growing');
  });

  it('a village fetches first what it is good at, also when it has less of something else', () => {
    const food = { wild_grain: 150, berries: 150, game: 150, flint_tools: 50 };
    const jobs = (role: string, goods: Record<string, number>): number[] => {
      const { home, plan, on } = begin({ ...food, ...goods }, { ...ready, way: 2 });
      Object.assign(home, { tier: 'village', roles: [role] });
      home.buildings.push('house');
      plan();
      return [on('wood'), on('stone')];
    };
    expect(jobs('timber', { wood: 90, stone: 30 })).toEqual([6, 0]);
    expect(jobs('mining', { wood: 30, stone: 90 })).toEqual([0, 6]);
    expect(jobs('farming', { wood: 90, stone: 30 })[1]).toBeGreaterThan(0);
  });
});

describe('survival comes first', () => {
  it('sends everybody for food when there is none', () => {
    const { plan, on, why, home } = begin();
    plan();
    expect(on('berries')).toBe(6);
    expect(why('meals')).toMatchObject({ cause: 'danger', workers: 4, days: 0 });
    expect(why('food')).toMatchObject({ cause: 'danger', need: fx(1), workers: 2 });
    expect(
      home.reasons.filter(({ cause }) => cause !== 'danger').every((row) => row.workers === 0),
    ).toBe(true);
  });

  it('takes builders off their work when food runs out within five days', () => {
    const { world, home, plan, on, why } = begin({ berries: 9, wood: 50 });
    planBuilding(home, 'house');
    home.jobs = [{ kind: 'build', workers: 6 }];
    plan();
    expect(on('build')).toBe(0);
    expect(on('berries')).toBe(6);
    expect(why('homes')).toMatchObject({ workers: 0 });
    // The next day enough comes in, so the work goes on.
    home.jobs = [{ kind: 'gather', resource: 'berries', workers: 6 }];
    world.tick += TICKS_PER_DAY;
    plan();
    expect(why('meals')?.cause).toBe('need');
    expect(on('build')).toBeGreaterThan(0);
  });

  it('makes the store last until spring', () => {
    const half = begin({ berries: 32 });
    winter(half.world);
    half.plan();
    expect(half.on('game')).toBe(6);
    // With plenty in store some people can do other work in winter.
    const full = begin({ berries: 50, game: 50, wild_grain: 50 });
    winter(full.world);
    full.plan();
    expect(full.why('meals')?.workers).toBe(0);
    expect(full.on('wood')).toBeGreaterThan(0);
  });

  it('gathers what brings most on that day: berries in summer, game in winter', () => {
    const { world, plan, home } = begin();
    plan();
    expect(home.plan[0]).toMatchObject({ resource: 'berries' });
    winter(world);
    plan();
    expect(home.plan[0]).toMatchObject({ resource: 'game' });
  });
});

describe('homes, tools and storage', () => {
  const FED = { berries: 32 };

  it('works backward: wood for a house first, then the house', () => {
    const first = begin(FED);
    first.plan();
    expect(first.on('wood')).toBe(2);
    expect(first.home.sites).toMatchObject([{ building: 'house', work: 0 }]);
    expect(first.why('homes')).toMatchObject({
      cause: 'need',
      building: 'house',
      waitsFor: ['wood'],
    });
    const second = begin({ ...FED, wood: 10 });
    second.plan();
    expect(second.on('build')).toBeGreaterThan(0);
    expect(second.why('homes')).toMatchObject({ building: 'house', waitsFor: [] });
  });

  it('puts a house on the list only once', () => {
    const { home, plan } = begin(FED);
    for (let i = 0; i < 5; i++) plan();
    expect(home.sites).toHaveLength(1);
  });

  it('finishes what was begun first', () => {
    const { home, plan, on } = begin({ ...FED, wood: 40 });
    planBuilding(home, 'house');
    planBuilding(home, 'knappers_hut');
    const hut = home.sites[1];
    if (hut) hut.work = fx(1);
    plan();
    expect(home.sites[0]?.building).toBe('knappers_hut');
    expect(on('build')).toBeGreaterThan(0);
  });

  it('builds a hut before it makes tools, and then fetches what they are made of', () => {
    const homes = { buildings: ['house', 'house'] };
    const without = begin(FED, homes);
    without.plan();
    expect(without.why('tools')).toMatchObject({ building: 'knappers_hut', waitsFor: ['wood'] });
    const empty = begin(FED, { buildings: [...homes.buildings, 'knappers_hut'] });
    empty.plan();
    expect(empty.why('tools')).toMatchObject({ cause: 'danger', waitsFor: ['stone', 'wood'] });
    expect(empty.on('stone') + empty.on('wood')).toBe(2);
    const ready = begin(
      { ...FED, stone: 3, wood: 3 },
      { buildings: [...homes.buildings, 'knappers_hut'] },
    );
    ready.plan();
    expect(ready.on('flint_tools')).toBe(2);
  });

  it('has no tools to want while nobody knows how to make them', () => {
    const { civ, plan, why } = begin(FED, { buildings: ['house', 'house'] });
    civ.technologies = [];
    plan();
    expect(why('tools')).toBeUndefined();
    expect(why('storage')?.workers).toBeGreaterThan(0);
  });

  it('needs more storehouses when the food it wants does not fit', () => {
    const many = { people: 100, buildings: [...Array<string>(18).fill('house'), 'storehouse'] };
    const middle = begin({}, many);
    middle.plan();
    expect(middle.why('storage')).toBeUndefined();
    const saving = begin({}, { ...many, people: 160, way: 0 });
    saving.plan();
    expect(saving.why('storage')).toMatchObject({ need: fx(1), building: 'storehouse' });
  });

  it('stops at the hundred people that one region has room for', () => {
    const houses = (count: number) => ({
      people: 96,
      buildings: Array<string>(count).fill('house'),
    });
    const nearly = begin(FED, houses(17));
    nearly.plan();
    expect(nearly.why('homes')?.building).toBe('house');
    const full = begin(FED, { ...houses(18), people: 100 });
    full.plan();
    expect(full.why('homes')).toBeUndefined();
  });
});

describe('sharing out the workers', () => {
  it('gives everybody work and nobody two jobs, in places of any size', () => {
    for (const people of [1, 2, 5, 10, 33, 100, 250]) {
      for (const way of [0, 1, 2] as const) {
        const { plan, workers, home } = begin({ berries: 20, wood: 30 }, { people, way });
        plan();
        expect(workers()).toBe(Math.trunc(people * 0.6));
        const told = home.reasons.reduce((sum, row) => sum + row.workers, 0);
        expect(told).toBe(workers());
      }
    }
  });

  it('does one thing at a time in a camp, and several in a larger place', () => {
    const atWork = (people: number, houses: number): number => {
      const { plan, home } = begin(people > 50 ? { berries: 190 } : { berries: 20 }, {
        people,
        buildings: [...Array<string>(houses).fill('house'), 'storehouse'],
        way: 1,
      });
      plan();
      const free = ['food', 'homes', 'tools', 'storage'];
      return home.reasons.filter((row) => free.includes(row.goal) && row.workers > 0).length;
    };
    expect(atWork(10, 0)).toBe(1);
    expect(atWork(100, 18)).toBeGreaterThan(1);
  });

  it('never sends more hunters than there is game', () => {
    const { world, plan, on } = begin({}, { people: 100 });
    winter(world);
    for (const row of world.deposits) if (row.resource === 'game') row.left = fx(0.5);
    plan();
    const left = world.deposits.filter((row) => row.resource === 'game').length * 0.5;
    expect(on('game')).toBeLessThanOrEqual(Math.ceil(left / 0.4));
  });
});

describe('the way of life changes what people do', () => {
  const done = { ...{ flint_tools: 20, stone: 5, wood: 5 }, ...{ berries: 33, wild_grain: 10 } };
  const settled = {
    people: 20,
    buildings: ['house', 'house', 'house', 'house', 'storehouse', 'knappers_hut'],
  };

  it('in how much food they want in store', () => {
    const wants = ([0, 1, 2] as const).map((way) => {
      const { plan, why } = begin({ ...done, berries: 50, wild_grain: 20 }, { ...settled, way });
      plan();
      return why('food')?.cause;
    });
    // 70 food are almost 9 days. Only who saves for winter wants more, and because of that.
    expect(wants).toEqual(['way of life', undefined, undefined]);
  });

  it('in what those do who are left over', () => {
    const gatherers = ([0, 1, 2] as const).map((way) => {
      const { plan, home } = begin({ ...done, berries: 150 }, { ...settled, way });
      plan();
      const food = new Set(FOODS);
      return home.plan.reduce(
        (sum, row) =>
          sum + (row.kind === 'gather' && food.has(row.resource) ? row.share / 1000 : 0),
        0,
      );
    });
    expect(gatherers[0]).toBeGreaterThan(gatherers[1] ?? 0);
    expect(gatherers[1]).toBeGreaterThan(gatherers[2] ?? 0);
  });

  it('in how much wood they cut where there is little', () => {
    const cutters = ([0, 1, 2] as const).map((way) => {
      const { world, plan, on } = begin(
        { berries: 200 },
        { people: 90, way, buildings: ['storehouse'] },
      );
      const [forest] = world.deposits.filter((row) => row.resource === 'wood' && row.left > 0);
      world.deposits = world.deposits.filter((row) => row.resource !== 'wood' || row === forest);
      // A forest of a thousand grows back five a day.
      planBefore(world);
      plan();
      return on('wood');
    });
    expect(cutters[0]).toBeLessThanOrEqual(5);
    expect(cutters[1]).toBeLessThanOrEqual(10);
    expect(cutters[2]).toBeGreaterThan(cutters[1] ?? 0);
  });
});

/** Puts the one forest that is left where the camp can reach it. */
function planBefore(world: World): void {
  const [home] = world.settlements;
  const forest = world.deposits.find((row) => row.resource === 'wood');
  const land = world.regions[home?.regions[0] ?? -1];
  if (!forest || !land) throw new Error('no forest');
  world.deposits = world.deposits.filter((row) => row !== forest);
  land.resources = [...new Set([...land.resources, 'wood'])].sort();
  world.deposits.push({ ...forest, region: land.id });
  world.deposits.sort((a, b) => a.region - b.region || (a.resource < b.resource ? -1 : 1));
  world.deposits.forEach((row, id) => (row.id = id));
}

const day = (world: World): void => {
  for (let i = 0; i < TICKS_PER_DAY; i++) step(world, data);
};

describe('ten years on twenty worlds', () => {
  it.each(Array.from({ length: 20 }, (_, i) => i + 1))('world %i lives and grows', (seed) => {
    const world = startGame({ seed, civilisations: 1, size: 'small' }, data);
    const [home] = world.settlements;
    if (!home) throw new Error('no camp');
    const years: number[] = [];
    let fewest: Fx = home.people;
    for (let i = 0; i < 600; i++) {
      day(world);
      if (home.people < fewest) fewest = home.people;
      if (i % 60 === 59) years.push(home.people);
      expect(home.hungryDays).toBeLessThanOrEqual(data.defaults.people.hungryDaysBeforeLoss);
    }
    expect(fewest).toBeGreaterThanOrEqual(fx(10));
    expect(years[9]).toBeGreaterThan(mul(fx(10), fx(5)));
    expect(years.every((people, i) => i === 0 || people >= (years[i - 1] ?? 0))).toBe(true);
    const has = (id: string): number => home.buildings.filter((each) => each === id).length;
    expect([has('house') > 10, has('storehouse') > 0, has('knappers_hut') > 0]).toEqual([
      true,
      true,
      true,
    ]);
    expect(amountOf(world.stores[0] ?? { id: 0, goods: [] }, 'flint_tools')).toBeGreaterThan(0);
  });

  it('comes to the same again, also when it is saved and loaded', () => {
    const play = (overnight = (world: World): World => world): string => {
      let world = startGame({ seed: 5, civilisations: 3, size: 'small' }, data);
      for (let i = 0; i < 120; i++) {
        day(world);
        // Every fifth night, as saving a whole world each night is slow on GitHub's computers.
        if (i % 5 === 4) world = overnight(world);
      }
      return hashWorld(world);
    };
    const once = play();
    expect(play()).toBe(once);
    expect(play((world) => deserialize(serialize(world)))).toBe(once);
  });
});

const cloned = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

describe('a people with two places', () => {
  it('plans for both, with a fair part of the store they share', () => {
    const { world, home, plan, store } = begin({ berries: 40 });
    world.settlements.push({
      ...cloned(home),
      ...{ id: 1, regions: [(home.regions[0] ?? 0) + 1], people: fx(30), store: store.id },
    });
    plan();
    const days = world.settlements.map(({ reasons }) => reasons[0]?.days ?? fx(0));
    expect(days[0]).toBe(days[1]);
    const [small, large] = world.settlements.map(({ plan: each }) =>
      each.reduce((sum: Fx, { share }) => add(sum, share), fx(0)),
    );
    expect(sub(large ?? fx(0), small ?? fx(0))).toBe(fx(12));
  });
});
