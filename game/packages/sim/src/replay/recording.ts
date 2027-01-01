import type { Command } from '../commands.ts';
import { hashWorld } from '../hash-world.ts';
import type { World, WorldSettings } from '../world.ts';

/** A command, and how many ticks the world had finished when it came. */
export interface RecordedCommand {
  tick: number;
  command: Command;
}

/**
 * A whole game from its first moment: how the world was started and every command it was given. The
 * rules make the rest again. What the game came to is here only to compare a replay with.
 */
export interface Recording {
  settings: WorldSettings;
  /** In the order they came. Also those that broke a rule, because the world ignores them again. */
  commands: RecordedCommand[];
  /** How many ticks were played to the end. */
  ticks: number;
  /** The fingerprint of each whole day, as `DailyFingerprint` makes it. */
  days: string[];
  /** What `hashWorld` gives at the end. Left out after a fault. */
  final?: string;
  /** The fault in the rules that ended the game, in the tick after `ticks`. */
  fault?: string;
}

/** The part of a recording that only the recorder knows. The rest is in the world. */
export type RecordedSoFar = Pick<Recording, 'settings' | 'commands' | 'days'>;
const NOTHING = { commands: [], days: [] };

/** Keeps the recording of a game while it is played. */
export class Recorder {
  readonly #settings: WorldSettings;
  readonly #commands: RecordedCommand[];
  readonly #days: string[];

  /** For a game that was saved, give what `sofar` was then, and the recording goes on. */
  constructor(
    settings: WorldSettings,
    { commands, days }: Omit<RecordedSoFar, 'settings'> = NOTHING,
  ) {
    this.#settings = settings;
    this.#commands = [...commands];
    this.#days = [...days];
  }

  /** What a save keeps, so that the recording of a loaded game still begins on its first day. */
  get sofar(): RecordedSoFar {
    return { settings: this.#settings, commands: [...this.#commands], days: [...this.#days] };
  }

  /** Call it before the world is given the command, so that a command that breaks the game is in it. */
  command(world: World, command: Command): void {
    this.#commands.push({ tick: world.tick, command });
  }

  /** Call it with the code of every day. */
  day(code: string): void {
    this.#days.push(code);
  }

  /** The recording up to now. The game can go on. With a `fault`, the world is half changed. */
  upTo(world: World, fault?: string): Recording {
    return {
      settings: this.#settings,
      commands: [...this.#commands],
      ticks: world.tick,
      days: [...this.#days],
      ...(fault === undefined ? { final: hashWorld(world) } : { fault }),
    };
  }
}
