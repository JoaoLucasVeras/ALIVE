import { createScout } from '../mover.ts';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { fnv1a64Bytes } from '@alive/data/hash';
import * as rng from '@alive/data/rng';
import { LAND_SHAPES, MAP_SIZES, testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import gamePackage from '../../../../package.json' with { type: 'json' };
import type { Command } from '../commands.ts';
import { takeFrom } from '../deposit.ts';
import { farm } from '../farmland.ts';
import { fx } from '../fx.ts';
import { hashWorld } from '../hash-world.ts';
import { setClaim } from '../region.ts';
import { createSettlement } from '../settlement.ts';
import { step } from '../step.ts';
import type { World, WorldSettings } from '../world.ts';
import { createWorld } from '../world.ts';
import { compareVersions, GAME_VERSION } from './game-version.ts';
import { SaveError } from './save-error.ts';
import { loadWorld, saveWorld } from './save-file.ts';
import { deserialize, serialize } from './serialize.ts';

const data = loadGameData(gameData);
/** A file as text and back, one character for each byte. */
const text = (file: Uint8Array): string => String.fromCharCode(...file);
const bytes = (from: string): Uint8Array => Uint8Array.from(from, (c) => c.charCodeAt(0));
/** A copy made without the code under test. */
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** A world in which every table the game has so far holds something. */
function livedIn(settings: Partial<WorldSettings> = {}, map = testMap()): World {
  const openings = [{ focus: { trade: 'high' }, wayOfLife: { food: 0 } }] as const;
  const world = createWorld({ seed: 7, civilisations: 3, openings, ...settings }, data, map);
  world.starts.forEach((region, civ) => {
    const people = world.civilisations[civ];
    const home = world.regions[region];
    if (!people || !home) return;
    people.name = ['Povo de São João', '文明 🏛', 'a "quoted"\nname\\'][civ] ?? '';
    people.technologies = ['farming', 'pottery'];
    people.research = { technology: 'weaving', done: fx(1.234), next: 'pottery' };
    people.trust = [{ civ: (civ + 1) % 3, value: fx(-12.5) }];
    people.orders = [{ id: civ, order: 'gatherFood' }];
    home.owner = civ;
    setClaim(home, civ, fx(3.5));
    world.settlements.push({ ...createSettlement(civ, civ, region), people: fx(31.25) });
    world.movers.push(createScout(civ, civ, region));
  });
  world.civilisations[0]?.mapsFrom.push(1);
  return world;
}

/** Plays with commands, farming and gathering, all decided by the seed and the tick alone. */
function play(world: World, until: number): World {
  while (world.tick < until) {
    const luck = rng.createStream(world.seed, `play ${world.tick}`);
    const commands: Command[] = [
      { type: 'Dummy', slot: rng.int(luck, 4), amount: fx(rng.int(luck, 9) - 4) },
    ];
    if (world.tick % 7 === 0) {
      const deposit = world.deposits[rng.int(luck, world.deposits.length)];
      const field = world.regions[world.starts[rng.int(luck, 3)] ?? 0];
      if (deposit) takeFrom(deposit, fx(1 + rng.int(luck, 90)));
      if (field) farm(field, data);
    }
    step(world, data, commands);
  }
  return world;
}

async function problemOf(file: Uint8Array, design = data): Promise<string> {
  const error: unknown = await loadWorld(file, design).then(
    () => 'loaded',
    (reason: unknown) => reason,
  );
  return error instanceof SaveError ? error.problem : String(error);
}

/** Replaces the line that says who made the file, and signs it again, as that version would. */
function madeBy(file: Uint8Array, change: object): Uint8Array {
  const [title = '', , line = '', ...world] = text(file).split('\n');
  const changed = { ...(JSON.parse(line) as object), ...change };
  const rest = [JSON.stringify(changed), ...world].join('\n');
  return bytes([title, fnv1a64Bytes(bytes(rest)), rest].join('\n'));
}

describe('a saved game goes on as if it had never stopped', () => {
  it.each([1, 2500, 2507, 4999])('saved at tick %i, played to 5,000', async (tick) => {
    const whole = play(livedIn(), 5000);
    const loaded = await loadWorld(await saveWorld(play(livedIn(), tick), data), data);
    expect(loaded.tick).toBe(tick);
    expect(play(loaded, 5000)).toEqual(whole);
    expect(hashWorld(loaded)).toBe(hashWorld(whole));
  });

  it('saved and loaded 50 times on the way', async () => {
    let world = livedIn();
    for (let tick = 100; tick <= 5000; tick += 100) {
      world = await loadWorld(await saveWorld(play(world, tick), data), data);
    }
    expect(hashWorld(world)).toBe(hashWorld(play(livedIn(), 5000)));
  });
});

describe('everything comes back', () => {
  it('every table, name and number of a world in use', async () => {
    const world = play(livedIn(), 333);
    const before = copy(world);
    const loaded = await loadWorld(await saveWorld(world, data), data);
    expect(loaded).toEqual(before);
    expect(world).toEqual(before);
    // The two share nothing: playing one leaves the other as it was.
    play(loaded, 400);
    expect(world).toEqual(before);
  });

  it.each(MAP_SIZES)(
    'a new %s world',
    async (size) => {
      const world = createWorld({ seed: 11, civilisations: 3, size, shape: 'islands' }, data);
      expect(await loadWorld(await saveWorld(world, data), data)).toEqual(world);
    },
    20_000,
  );

  it.each(LAND_SHAPES)('a small world of %s', async (shape) => {
    const world = createWorld({ seed: 12, civilisations: 2, size: 'small', shape }, data);
    expect(await loadWorld(await saveWorld(world, data), data)).toEqual(world);
  });

  it('as text too, the same text for the same world', () => {
    const world = play(livedIn(), 50);
    expect(deserialize(serialize(world))).toEqual(world);
    expect(serialize(deserialize(serialize(world)))).toBe(serialize(world));
  });

  it('refuses to save a world that breaks the rules', async () => {
    const world = livedIn();
    world.dummy[0] = 0.5 as never;
    await expect(saveWorld(world, data)).rejects.toThrow('world.dummy[0] is not a whole number');
  });
});

describe('a damaged file is refused', () => {
  // A tiny world, so that every single byte can be tried.
  const file = saveWorld({ ...livedIn(), regions: [], deposits: [] }, data);

  it('with any one byte changed', async () => {
    const good = await file;
    for (let i = 0; i < good.length; i++) {
      for (const change of [1, 128, 255]) {
        const bad = good.slice();
        bad[i] = (good[i] ?? 0) ^ change;
        const expected = i < 'ALIVE save\n'.length ? 'not a save' : 'damaged';
        expect(await problemOf(bad), `byte ${i}`).toBe(expected);
      }
    }
  });

  it('cut short anywhere', async () => {
    const good = await file;
    for (let length = 0; length < good.length; length++) {
      const expected = length < 'ALIVE save\n'.length ? 'not a save' : 'damaged';
      expect(await problemOf(good.subarray(0, length)), `${length} bytes`).toBe(expected);
    }
  });

  it('with something added, a part missing or two parts swapped', async () => {
    const good = [...(await file)];
    const middle = good.length >> 1;
    const swapped = [...good];
    [swapped[middle], swapped[middle + 1]] = [good[middle + 1] ?? 0, good[middle] ?? 0];
    expect(swapped).not.toEqual(good);
    const missing = good.filter((_, i) => i < middle || i >= middle + 5);
    for (const bad of [[...good, 0], [...good, ...good], missing, swapped]) {
      expect(await problemOf(Uint8Array.from(bad))).toBe('damaged');
    }
  });

  it.each(['', 'hello', '{"tick":1}', '\u0000\u0001', 'alive save\n'])(
    'and %j is not a save',
    async (content) => {
      expect(await problemOf(bytes(content))).toBe('not a save');
    },
  );
});

describe('a file from another version is refused', () => {
  const file = saveWorld(livedIn(), data);

  it.each([
    ['0.2.9', 'older version'],
    ['0.0.30', 'older version'],
    ['0.4.1', 'newer version'],
    ['0.10.0', 'newer version'],
    ['1.0.0', 'newer version'],
  ])('version %s: %s', async (game, problem) => {
    const other = madeBy(await file, { game });
    expect(await problemOf(other)).toBe(problem);
    await expect(loadWorld(other, data)).rejects.toThrow(`version of the game, ${game}.`);
  });

  it('even when that version packs the world in another way', async () => {
    const [title = '', , line = ''] = text(await file).split('\n');
    const rest = `${line.replace(GAME_VERSION, '9.0.0')}\nnot gzip`;
    const other = bytes([title, fnv1a64Bytes(bytes(rest)), rest].join('\n'));
    expect(await problemOf(other)).toBe('newer version');
  });

  it('the same version with one other design number', async () => {
    const changed = copy(data);
    changed.defaults.time.daysPerSeason += 1;
    expect(await problemOf(await file, changed)).toBe('other build');
    expect(await problemOf(await file)).toBe('loaded');
  });

  it('the version is the one of the game', () => {
    expect(GAME_VERSION).toBe(gamePackage.version);
  });

  it('versions are compared number by number', () => {
    const order = ['0.2.0', '0.2.1', '0.3.0', '0.10.0', '1.0.0'];
    order.forEach((a, i) =>
      order.forEach((b, j) => {
        expect(Math.sign(compareVersions(a, b))).toBe(Math.sign(i - j));
      }),
    );
  });
});
