import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { distance } from '@alive/hex';
import { isWater } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import type { Disaster } from './disasters.ts';
import { foodLeftOn, hardshipsOn, planDisasters, shareOf } from './disasters.ts';
import { FULL_FERTILITY } from './farmland.ts';
import { fx, toNumber } from './fx.ts';
import { hashWorld } from './hash-world.ts';
import { viewRegion } from './region-view.ts';
import { deserialize, serialize } from './save/index.ts';
import { startGame } from './start-game.ts';
import { step, TICKS_PER_DAY } from './step.ts';
import { amountOf } from './store.ts';
import { livesByElders, withoutDisasters } from './test-people.ts';
import { workedLand } from './worked-land.ts';
import type { World } from './world.ts';
import { createWorld } from './world.ts';

const data = loadGameData(gameData);
const { disasters, time } = data.defaults;
const YEAR = time.daysPerYear;
const land = (seed: number, size: 'small' | 'medium' = 'medium'): World =>
  createWorld({ seed, civilisations: 1, size }, data);

/** Everything that is settled in so many years, each once. */
function history(world: World, years: number): Disaster[] {
  const all = new Map<number, Disaster>();
  for (let year = 0; year < years; year++) {
    planDisasters(world, year * YEAR, data);
    for (const each of world.events) all.set(each.starts * 1000 + each.id, each);
  }
  return [...all.values()];
}

describe('where and when droughts and floods come', () => {
  const world = land(3);
  const all = history(world, 40);

  it('the same seed has the same ones, and another seed others', () => {
    expect(history(land(3), 40)).toEqual(all);
    expect(history(land(4), 40)).not.toEqual(all);
  });

  it('none comes in the first year', () => {
    expect(Math.min(...all.map(({ starts }) => starts))).toBeGreaterThanOrEqual(YEAR);
  });

  it('each strikes in its own season, and lasts as long as the design says', () => {
    for (const { kind, starts, ends } of all) {
      const rules = disasters[kind];
      expect(starts % YEAR).toBeGreaterThanOrEqual(rules.firstDay);
      expect(starts % YEAR).toBeLessThanOrEqual(rules.lastDay);
      expect(ends - starts).toBe(rules.days);
    }
  });

  it('a drought covers land close together, and a flood only land beside a river', () => {
    for (const { kind, regions } of all) {
      expect(regions.length).toBeLessThanOrEqual(disasters[kind].regions);
      expect(regions).toEqual([...new Set(regions)].sort((a, b) => a - b));
      for (const id of regions) {
        const region = world.regions[id];
        if (!region) throw new Error(`no region ${id}`);
        expect(isWater(region)).toBe(false);
        if (kind === 'flood') expect(region.rivers.length).toBeGreaterThan(0);
        const near = regions.filter((other) => {
          const there = world.regions[other];
          return there && distance(region, there) <= 2;
        });
        if (regions.length > 1) expect(near.length).toBeGreaterThan(1);
      }
    }
  });

  it('land that was hit has two quiet years', () => {
    const last = new Map<number, number>();
    for (const { regions, starts, ends } of all.sort((a, b) => a.starts - b.starts)) {
      for (const id of regions) {
        const before = last.get(id);
        if (before !== undefined) expect(starts - before).toBeGreaterThan(YEAR);
        last.set(id, ends);
      }
    }
  });

  it('hits about as much land in a year as the design says', () => {
    for (const kind of ['drought', 'flood'] as const) {
      const fits = world.regions.filter(
        (region) => !isWater(region) && (kind === 'drought' || region.rivers.length > 0),
      );
      const hit = all.filter((each) => each.kind === kind);
      const regions = hit.reduce((sum, each) => sum + each.regions.length, 0);
      const percent = (100 * regions) / fits.length / 39;
      const wanted = toNumber(disasters[kind].percentPerYear);
      expect(percent).toBeGreaterThan(wanted * 0.6);
      expect(percent).toBeLessThan(wanted * 1.1);
    }
  });
});

describe('what they do to the food', () => {
  const drought: Disaster = { id: 0, kind: 'drought', regions: [1, 2], starts: 90, ends: 105 };
  const events = [drought];

  it('takes food only while it lasts, and only on its land', () => {
    expect(foodLeftOn({ events }, 89, data).size).toBe(0);
    expect([...foodLeftOn({ events }, 90, data).keys()]).toEqual([1, 2]);
    expect([...foodLeftOn({ events }, 104, data).keys()]).toEqual([1, 2]);
    expect(foodLeftOn({ events }, 105, data).size).toBe(0);
  });

  it('a place that finds food on other land too loses only a part', () => {
    const left = new Map([[1, fx(0)]]);
    expect(toNumber(shareOf([1, 2, 3, 4], left))).toBe(0.75);
    expect(toNumber(shareOf([1], left))).toBe(0);
    expect(toNumber(shareOf([], left))).toBe(1);
  });
});

/** A small world where a disaster strikes all the land around the first camp. */
function struck(kind: Disaster['kind'], starts: number, until: number) {
  const calm = withoutDisasters(data);
  const world = startGame({ seed: 5, civilisations: 1, size: 'small' }, calm);
  livesByElders(world);
  const [home] = world.settlements;
  if (!home) throw new Error('no camp');
  const regions = workedLand(world, home, data).sort((a, b) => a - b);
  const ends = starts + disasters[kind].days;
  world.events.push({ id: 0, kind, regions, starts, ends });
  const foods = [...data.resources, ...data.goods].filter(({ food }) => food);
  const held: number[] = [];
  const gathered: number[] = [];
  const pass = (to: number): void => {
    while (world.tick < to * TICKS_PER_DAY) {
      step(world, calm);
      if (world.tick % TICKS_PER_DAY !== 0) continue;
      const store = world.stores.find(({ id }) => id === home.store);
      held.push(
        foods.reduce((sum, { id }) => sum + (store ? toNumber(amountOf(store, id)) : 0), 0),
      );
      gathered.push(home.jobs.length);
    }
  };
  pass(until);
  return { world, home, regions, held, pass };
}

describe('a drought near a camp', () => {
  it('can be seen in the store: it fills before and empties meanwhile', () => {
    const { held } = struck('drought', 90, 105);
    const at = (day: number): number => held[day - 1] ?? 0;
    expect(at(90)).toBeGreaterThan(at(84));
    expect(at(105)).toBeLessThan(at(90) / 2);
  });

  it('makes people gather more from the warning on', () => {
    const hit = struck('drought', 90, 86);
    const usual = struck('drought', 9000, 86);
    const extra = ({ home }: typeof hit): number =>
      home.reasons.find(({ goal }) => goal === 'food')?.need ?? 0;
    expect(extra(hit)).toBeGreaterThan(extra(usual));
  });
});

describe('a flood', () => {
  it('leaves soil that gives more for about a year, and then is as before', () => {
    const { world, regions, pass } = struck('flood', 65, 73);
    const soil = (): number => toNumber(world.regions[regions[0] ?? 0]?.fertility ?? fx(0));
    expect(soil()).toBe(toNumber(disasters.floodSoil.fertility));
    pass(73 + 30);
    expect(soil()).toBeCloseTo(1.13, 1);
    pass(73 + 70);
    expect(soil()).toBe(toNumber(FULL_FERTILITY));
  });
});

describe('what people can tell of it', () => {
  it('nothing before the warning, then when it strikes and ends', () => {
    const { world, regions, pass } = struck('drought', 90, 84);
    const [id = 0] = regions;
    const seen = () => viewRegion(world, 0, id, data)?.now?.hardship;
    expect(seen()).toBeNull();
    pass(85);
    expect(seen()).toEqual({ kind: 'drought', starts: 90, ends: 105 });
    expect(hardshipsOn(world, 109, data).size).toBe(regions.length);
    expect(hardshipsOn(world, 110, data).size).toBe(0);
  });

  it('is saved with the game, and is part of the fingerprint', () => {
    const { world } = struck('drought', 90, 10);
    const back = deserialize(serialize(world));
    expect(hashWorld(back)).toBe(hashWorld(world));
    back.events = [];
    expect(hashWorld(back)).not.toBe(hashWorld(world));
  });
});
