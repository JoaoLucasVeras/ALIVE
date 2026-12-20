import type { Command } from './commands.ts';
import type { Row, World } from './world.ts';

/** Runs on every tick. */
export interface TickSystem {
  name: string;
  every: 'tick';
  run(world: World, commands: readonly Command[]): void;
}

/** Runs once a day, on the day's first tick. */
export interface DailySystem {
  name: string;
  every: 'day';
  run(world: World): void;
}

/** Runs once a day for each row, spread over the day: row `n` runs on tick `n mod 20`. */
export interface SlicedSystem {
  name: string;
  every: 'day, in slices';
  rows(world: World): readonly Row[];
  run(world: World, row: Row): void;
}

export type System = TickSystem | DailySystem | SlicedSystem;
