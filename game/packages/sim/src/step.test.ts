import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { describe, expect, it } from 'vitest';
import { createCivilisation } from './civilisation.ts';
import type { Command } from './commands.ts';
import { fx } from './fx.ts';
import { hashWorld } from './hash-world.ts';
import { step, TICKS_PER_DAY } from './step.ts';
import type { System } from './system.ts';
import { SYSTEMS } from './systems/index.ts';
import type { World } from './world.ts';
import { createWorld } from './world.ts';

const data = loadGameData(gameData);
const newWorld = (seed: number): World => createWorld({ seed, civilisations: 2 }, data);

function run(world: World, ticks: number): World {
  for (let i = 0; i < ticks; i++) step(world, data);
  return world;
}

describe('the same start gives the same game', () => {
  it('two runs of 10,000 ticks with one seed match, and another seed differs', () => {
    const first = hashWorld(run(newWorld(1), 10_000));
    const second = hashWorld(run(newWorld(1), 10_000));
    const other = hashWorld(run(newWorld(2), 10_000));
    expect(second).toBe(first);
    expect(other).not.toBe(first);
  });

  it('a game saved half way and loaded again ends the same', () => {
    const whole = run(newWorld(5), 1000);
    const half = run(newWorld(5), 500);
    const loaded = run(JSON.parse(JSON.stringify(half)) as World, 500);
    expect(hashWorld(loaded)).toBe(hashWorld(whole));
  });

  it('one changed command changes the fingerprint', () => {
    const left = newWorld(1);
    const right = newWorld(1);
    step(left, data, [{ type: 'Dummy', slot: 0, amount: fx(5) }]);
    step(right, data, [{ type: 'Dummy', slot: 0, amount: fx(6) }]);
    expect(hashWorld(left)).not.toBe(hashWorld(right));
  });

  it('a change of one thousandth changes the fingerprint', () => {
    const left = newWorld(1);
    const right = newWorld(1);
    right.dummy[0] = fx(100.001);
    expect(hashWorld(left)).not.toBe(hashWorld(right));
  });

  it('ignores illegal commands', () => {
    const left = newWorld(1);
    const right = newWorld(1);
    step(left, data, [
      { type: 'Dummy', slot: 99, amount: fx(5) },
      { type: 'Dummy', slot: 0, amount: 0.5 } as unknown as Command,
      { type: 'Dummy', slot: 0, amount: Number.MAX_SAFE_INTEGER } as unknown as Command,
    ]);
    step(right, data);
    expect(hashWorld(left)).toBe(hashWorld(right));
  });
});

describe('when systems run', () => {
  it('follows the order in the engine design', () => {
    expect(SYSTEMS.map((system) => system.name)).toEqual([
      'commands',
      'movers',
      'civilisation AI',
      'labour',
      'tools',
      'gathering',
      'crafting',
      'construction',
      'stores',
      'eating',
      'spoilage',
      'population',
      'tiers',
      'spreading',
      'research',
      'territory',
      'diplomacy',
      'sight',
      'environment',
      'decisions',
      'victory',
      'dummy',
    ]);
  });

  it('every tick, once a day, and one slice at a time', () => {
    const world = newWorld(1);
    world.civilisations = [0, 3, 23].map((id) => createCivilisation(id));
    const log: string[] = [];
    const systems: System[] = [
      { name: 'tick', every: 'tick', run: () => void log.push('tick') },
      { name: 'day', every: 'day', run: (w) => void log.push(`day@${w.tick}`) },
      {
        name: 'slice',
        every: 'day, in slices',
        rows: (w) => w.civilisations,
        run: (w, row) => void log.push(`civ${row.id}@${w.tick}`),
      },
    ];
    for (let i = 0; i < TICKS_PER_DAY * 2; i++) step(world, data, [], systems);
    expect(log.filter((entry) => entry === 'tick')).toHaveLength(40);
    expect(log.filter((entry) => entry !== 'tick')).toEqual([
      'day@0',
      'civ0@0',
      'civ3@3',
      'civ23@3',
      'day@20',
      'civ0@20',
      'civ3@23',
      'civ23@23',
    ]);
  });
});
