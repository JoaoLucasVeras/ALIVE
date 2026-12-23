import type { GameData } from '@alive/data';
import type { Command } from './commands.ts';
import type { Row, World } from './world.ts';

/** Runs on every tick. Every system also gets the design data, which never changes in a game. */
export interface TickSystem {
  name: string;
  every: 'tick';
  run(world: World, commands: readonly Command[], data: GameData): void;
}

/** Runs once a day, on the day's first tick. */
export interface DailySystem {
  name: string;
  every: 'day';
  run(world: World, data: GameData): void;
}

/** Runs once a day for each row, spread over the day: row `n` runs on tick `n mod 20`. */
export interface SlicedSystem {
  name: string;
  every: 'day, in slices';
  rows(world: World): readonly Row[];
  run(world: World, row: Row, data: GameData): void;
}

export type System = TickSystem | DailySystem | SlicedSystem;
