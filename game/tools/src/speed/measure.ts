import type { GameData } from '@alive/data';
import type { Command, Row, System, World } from '@alive/sim';
import { DailyFingerprint, hashWorld, step, TICKS_PER_DAY } from '@alive/sim';
import type { Catalogue } from './catalogue.ts';
import { standIns } from './rules/index.ts';
import type { TestGame, TestWorld } from './test-world.ts';
import { asWorld } from './test-world.ts';

export interface Measured {
  /** Milliseconds. */
  averageTick: number;
  /** Only one tick in a hundred is slower. */
  slowTick: number;
  worstTick: number;
  /** One twentieth of the fingerprint of the day, on top of every tick. */
  fingerprint: number;
  /** The slowest of those over a few days. */
  worstFingerprint: number;
  /** `hashWorld`, which reads the whole world at once. The game does not need it while it runs. */
  wholeFingerprint: number;
  /** Copying one tick's changes for the screen, on top of the ticks. */
  sendChanges: number;
  /** Average milliseconds per tick of each system. */
  systems: Record<string, number>;
  /** Size of the world written as text. */
  saveBytes: number;
  settlements: number;
}

export interface MeasureOptions {
  warmUpDays: number;
  days: number;
}

/** Runs a test world and times it with the given clock, in milliseconds. */
export function measure(
  game: TestGame,
  catalogue: Catalogue,
  clock: () => number,
  { warmUpDays, days }: MeasureOptions = { warmUpDays: 60, days: 60 },
): Measured {
  const { world, data } = game;
  const systems = standIns(game, catalogue);
  for (let i = 0; i < warmUpDays * TICKS_PER_DAY; i++) step(asWorld(world), data, [], systems);

  const ticks: number[] = [];
  for (let i = 0; i < days * TICKS_PER_DAY; i++) {
    const start = clock();
    step(asWorld(world), data, [], systems);
    ticks.push(clock() - start);
  }
  const total = ticks.reduce((sum, time) => sum + time, 0);
  const sorted = [...ticks].sort((a, b) => a - b);

  // Timed apart, because the timing itself takes time.
  const spent: Record<string, number> = {};
  const timed = systems.map((system) => timedSystem(system, clock, spent));
  const profileDays = Math.max(1, Math.round(days / 4));
  for (let i = 0; i < profileDays * TICKS_PER_DAY; i++) step(asWorld(world), data, [], timed);
  for (const name of Object.keys(spent))
    spent[name] = (spent[name] ?? 0) / (profileDays * TICKS_PER_DAY);

  const daily = new DailyFingerprint(asWorld(world));
  const prints: number[] = [];
  for (let i = 0; i < profileDays * TICKS_PER_DAY; i++) {
    step(asWorld(world), data, [], systems);
    const start = clock();
    daily.afterStep(asWorld(world));
    prints.push(clock() - start);
  }
  const whole = repeat(5, clock, () => hashWorld(asWorld(world)));
  const copies = repeat(TICKS_PER_DAY, clock, (tick) => structuredClone(changes(world, tick)));
  return {
    averageTick: total / ticks.length,
    slowTick: sorted[Math.floor(sorted.length * 0.99)] ?? 0,
    worstTick: sorted[sorted.length - 1] ?? 0,
    fingerprint: prints.reduce((sum, time) => sum + time, 0) / prints.length,
    worstFingerprint: Math.max(...prints),
    wholeFingerprint: whole,
    sendChanges: copies,
    systems: spent,
    saveBytes: JSON.stringify(world).length,
    settlements: world.settlements.length,
  };
}

/** What the screen would need after one tick: everyone on the move, and the rows just changed. */
function changes(world: TestWorld, tick: number) {
  const slice = <T extends { id: number }>(rows: readonly T[]): T[] =>
    rows.filter((row) => row.id % TICKS_PER_DAY === tick);
  return {
    movers: world.movers.map(({ id, route, at, progress }) => ({
      id,
      region: route[at],
      progress,
    })),
    regions: slice(world.regions),
    settlements: slice(world.settlements),
    stores: slice(world.stores),
  };
}

/** The average time of a few runs. */
function repeat(times: number, clock: () => number, run: (i: number) => unknown): number {
  const start = clock();
  for (let i = 0; i < times; i++) run(i);
  return (clock() - start) / times;
}

function timedSystem(system: System, clock: () => number, spent: Record<string, number>): System {
  const time = (run: () => void): void => {
    const start = clock();
    run();
    spent[system.name] = (spent[system.name] ?? 0) + clock() - start;
  };
  switch (system.every) {
    case 'tick':
      return {
        ...system,
        run: (world: World, commands: readonly Command[], data: GameData) =>
          time(() => system.run(world, commands, data)),
      };
    case 'day':
      return {
        ...system,
        run: (world: World, data: GameData) => time(() => system.run(world, data)),
      };
    case 'day, in slices':
      return {
        ...system,
        run: (world: World, row: Row, data: GameData) => time(() => system.run(world, row, data)),
      };
  }
}
