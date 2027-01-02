import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import * as rng from '@alive/data/rng';
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { canonical } from './canonical.ts';
import { fx } from './fx.ts';
import { DailyFingerprint, hashWorld } from './hash-world.ts';
import { Mixer } from './mixer.ts';
import { setClaim } from './region.ts';
import { deserialize, serialize } from './save/serialize.ts';
import { createSettlement } from './settlement.ts';
import { step, TICKS_PER_DAY } from './step.ts';
import { createScout } from './mover.ts';
import type { World } from './world.ts';
import { createWorld } from './world.ts';

const data = loadGameData(gameData);

/** A world with something in every table that the game fills so far. */
function playedWorld(days = 3): World {
  const world = createWorld({ seed: 7, civilisations: 3 }, data, testMap());
  world.starts.forEach((region, civ) => {
    world.settlements.push(createSettlement(civ, civ, region));
    world.movers.push(createScout(civ, civ, region));
    const start = world.regions[region];
    if (start) setClaim(start, civ, fx(2.5));
  });
  world.civilisations[0]?.mapsFrom.push(1);
  world.civilisations[1]?.trust.push({ civ: 0, value: fx(-12) });
  const [first] = world.civilisations;
  if (first) first.name = 'São 文明';
  for (let i = 0; i < days * TICKS_PER_DAY; i++) step(world, data);
  return world;
}

/** The fingerprint of the next day, on a copy. `change` may touch the world after one of its ticks. */
function nextDay(from: World, change?: (world: World) => void, afterTick = -1, days = 1): string {
  const world = copy(from);
  const daily = new DailyFingerprint(world);
  let code: string | undefined;
  if (afterTick < 0) change?.(world);
  for (let i = 0; i < days * TICKS_PER_DAY; i++) {
    step(world, data, [], []);
    code = daily.afterStep(world) ?? code;
    if (i === afterTick) change?.(world);
  }
  return code ?? 'none';
}

/** Copies the lists and objects, and keeps what a real world must not hold. */
function copy<T>(value: T): T {
  if (Array.isArray(value)) return value.slice().map(copy) as T;
  if (typeof value !== 'object' || value === null || value instanceof Map) return value;
  return Object.fromEntries(Object.entries(value).map(([key, inside]) => [key, copy(inside)])) as T;
}

type Holder = Record<string | number, unknown>;

/** Every single value in the world, with the list or object that holds it. */
function* values(value: unknown): Generator<[holder: Holder, key: string]> {
  if (typeof value !== 'object' || value === null) return;
  for (const [key, inside] of Object.entries(value)) {
    if (typeof inside === 'object' && inside !== null) yield* values(inside);
    else yield [value as Holder, key];
  }
}

const other = (value: unknown): unknown => {
  if (typeof value === 'number') return value + 1;
  if (typeof value === 'boolean') return !value;
  return value === null ? 0 : `${String(value)}x`;
};

describe('the fingerprint of a world', () => {
  it('is another one when any single value changes', () => {
    const world = playedWorld();
    const before = hashWorld(world);
    let tried = 0;
    let same = 0;
    for (const [holder, key] of values(world)) {
      if (key === 'id') continue;
      const value = holder[key];
      holder[key] = other(value);
      if (hashWorld(world) === before) same += 1;
      holder[key] = value;
      tried += 1;
    }
    expect(tried).toBeGreaterThan(2000);
    expect(same).toBe(0);
    expect(hashWorld(world)).toBe(before);
  });

  it('is the same after saving and loading, which puts the fields in another order', () => {
    const world = playedWorld();
    const loaded = deserialize(serialize(world));
    expect(Object.keys(loaded)).not.toEqual(Object.keys(world));
    expect(hashWorld(loaded)).toBe(hashWorld(world));
    expect(nextDay(loaded)).toBe(nextDay(world));
  });

  it.each<[string, (world: World) => void]>([
    ['a row is gone', (world) => world.deposits.pop()],
    [
      'a row is new',
      (world) => world.events.push({ id: 0, kind: 'flood', regions: [3], starts: 70, ends: 78 }),
    ],
    ['a list inside a row grows', (world) => world.regions[30]?.fog.push(0)],
    ['two regions trade places', (world) => swapFields(world, 'temperature', 'rainfall')],
    ['a field is new', (world) => Object.assign(world.regions[5] ?? {}, { extra: 0 })],
    ['a field is new in the world itself', (world) => Object.assign(world, { extra: 0 })],
  ])('is another one when %s', (_name, change) => {
    const world = playedWorld();
    const [before, dayBefore] = [hashWorld(world), nextDay(world)];
    change(world);
    expect(hashWorld(world)).not.toBe(before);
    expect(nextDay(world)).not.toBe(dayBefore);
  });
});

/** Gives one region the climate of another that has a different one, and the other way round. */
function swapFields(world: World, ...fields: ('temperature' | 'rainfall')[]): void {
  const [first] = world.regions;
  const second = world.regions.find((region) => region.temperature !== first?.temperature);
  if (!first || !second) throw new Error('the test map has one climate');
  for (const field of fields) {
    const kept = first[field];
    Object.assign(first, { [field]: second[field] });
    Object.assign(second, { [field]: kept });
  }
}

describe('the fingerprint made over a day', () => {
  it('has a code on the last tick of each day only', () => {
    const world = playedWorld(1);
    const daily = new DailyFingerprint(world);
    const codes = Array.from({ length: 3 * TICKS_PER_DAY }, () => {
      step(world, data);
      return daily.afterStep(world);
    });
    const days = codes.filter((code) => code !== undefined);
    expect(days).toHaveLength(3);
    expect(new Set(days).size).toBe(3);
    expect([19, 39, 59].map((tick) => codes[tick])).toEqual(days);
  });

  it('has no code for a day it did not follow from the start', () => {
    const world = playedWorld(1);
    for (let i = 0; i < 7; i++) step(world, data);
    const daily = new DailyFingerprint(world);
    const codes: (string | undefined)[] = [];
    for (let i = 7; i < 2 * TICKS_PER_DAY; i++) {
      step(world, data);
      codes.push(daily.afterStep(world));
    }
    expect(codes.filter((code) => code !== undefined)).toHaveLength(1);
    expect(codes.at(-1)).toBeDefined();
  });

  it('has no code for a day with a tick left out', () => {
    const world = playedWorld(1);
    const daily = new DailyFingerprint(world);
    for (let i = 0; i < TICKS_PER_DAY; i++) {
      step(world, data);
      if (i !== 11) expect(daily.afterStep(world)).toBeUndefined();
    }
  });

  it('is another one when any single value was different at the start of the day', () => {
    const world = playedWorld();
    const before = nextDay(world);
    // Every 20th row is read in the same tick, so 60 regions in a row cover each part three times.
    const some: World = { ...world, regions: world.regions.slice(0, 60) };
    const short = nextDay(some);
    expect(short).not.toBe(before);
    let same = 0;
    for (const [holder, key] of values(some)) {
      if (key === 'id' || key === 'tick') continue;
      const value = holder[key];
      holder[key] = other(value);
      if (nextDay(some) === short) same += 1;
      holder[key] = value;
    }
    expect(same).toBe(0);
  });

  it('notices a difference that begins in any tick by the end of the next day', () => {
    const world = playedWorld();
    const before = nextDay(world, undefined, -1, 2);
    for (let tick = 0; tick < TICKS_PER_DAY; tick++) {
      for (const id of [0, 19, 20, 77]) {
        const change = (changed: World): void => {
          const region = changed.regions[id];
          if (region) region.fertility = fx(0.123);
        };
        expect(nextDay(world, change, tick, 2)).not.toBe(before);
      }
    }
  });
});

describe('what a fingerprint refuses', () => {
  it.each<[string, (world: World) => void, string]>([
    [
      'a fraction',
      (w) => ((w.regions[33] as unknown as Holder)['fertility'] = 0.5),
      'world.regions[33].fert',
    ],
    ['not a number', (w) => (w.seed = NaN), 'world.seed is not a whole number'],
    [
      'a missing value',
      (w) => ((w.movers[1] as unknown as Holder)['civ'] = undefined),
      'world.movers[1].civ',
    ],
    ['a special object', (w) => Object.assign(w, { extra: new Map() }), 'world.extra is not plain'],
    ['a gap in a table', (w) => delete w.deposits[4], 'world.deposits[4] is not plain data'],
    ['rows out of order', (w) => w.regions.reverse(), 'world.regions is not sorted by id'],
    [
      'the same id twice',
      (w) => w.settlements.push(createSettlement(2, 0, 9)),
      'world.settlements is not sorted by id at position 3',
    ],
  ])('%s, and says where it is', (_name, change, message) => {
    const world = playedWorld(1);
    change(world);
    expect(() => hashWorld(world)).toThrow(message);
    expect(() => new DailyFingerprint(world)).toThrow(message);
    expect(() => nextDay(playedWorld(1), change, 2, 2)).toThrow(message);
  });
});

const codeOf = (value: unknown): string => {
  const mixer = new Mixer();
  mixer.add(value);
  return mixer.code;
};

describe('the mixer', () => {
  it('tells apart values that look alike', () => {
    const alike = [
      ...[
        0,
        1,
        -1,
        2 ** 31,
        2 ** 32,
        2 ** 32 + 1,
        -(2 ** 31),
        -(2 ** 32),
        2 ** 53 - 1,
        1 - 2 ** 53,
      ],
      ...[null, false, true, '', '0', '1', 'null', 'é', 'e', '文', '明'],
      ...[[], {}, [0], [[]], [null], [0, 0], [[0], 0], [0, [0]], ['ab'], ['a', 'b'], ['', 'ab']],
      ...[{ a: 0 }, { b: 0 }, { a: 0, b: 0 }, { ab: 0 }, { a: { b: 0 } }, [{ a: 0 }, { b: 0 }]],
    ];
    expect(new Set(alike.map(codeOf)).size).toBe(alike.length);
  });

  it('gives the same code exactly when the canonical text is the same', () => {
    const luck = rng.createStream(3, 'mixer');
    const codes = new Map<string, string>();
    const texts = new Map<string, string>();
    for (let i = 0; i < 20_000; i++) {
      const value = anything(luck, 3);
      const [text, code] = [canonical(value), codeOf(value)];
      expect(codes.get(text) ?? code).toBe(code);
      expect(texts.get(code) ?? text).toBe(text);
      codes.set(text, code);
      texts.set(code, text);
    }
    expect(codes.size).toBeGreaterThan(1000);
    expect(codeOf([-0])).toBe(codeOf([0]));
  });

  it('gives half a million small changes of two numbers half a million codes', () => {
    const codes = new Set<string>();
    for (let i = 0; i < 720; i++) {
      for (let j = 0; j < 720; j++) codes.add(codeOf([i, j, 5]));
    }
    expect(codes.size).toBe(720 * 720);
  });
});

/** Small random data, so that the same one often comes up again. */
function anything(luck: rng.RngStream, depth: number): unknown {
  const many = (): unknown[] =>
    Array.from({ length: rng.int(luck, 3) }, () => anything(luck, depth - 1));
  switch (rng.int(luck, depth > 0 ? 6 : 4)) {
    case 0:
      return rng.int(luck, 5) - 2;
    case 1:
      return rng.int(luck, 2) === 0;
    case 2:
      return rng.pick(luck, ['', 'a', 'b', 'ab', 'é']);
    case 3:
      return null;
    case 4:
      return many();
    default:
      return Object.fromEntries(many().map((item) => [rng.pick(luck, ['a', 'b', 'c']), item]));
  }
}
