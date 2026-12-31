import type { GameData } from '@alive/data';
import { DailyFingerprint } from '../hash-world.ts';
import { startGame } from '../start-game.ts';
import { step } from '../step.ts';
import type { System } from '../system.ts';
import { applyCommands } from '../systems/apply-commands.ts';
import { SYSTEMS } from '../systems/index.ts';
import { TICKS_PER_DAY } from '../ticks.ts';
import type { World, WorldSettings } from '../world.ts';
import type { Recording } from './recording.ts';
import { Recorder } from './recording.ts';

export interface ReplayOptions {
  /** For tests and reports: other rules, and another way to start, when the game had them too. */
  systems?: readonly System[];
  start?: (settings: WorldSettings, data: GameData) => World;
}

/** Plays a recorded game again, tick by tick, and records it anew. */
export class Replay {
  readonly world: World;
  readonly #recording: Recording;
  readonly #data: GameData;
  readonly #systems: readonly System[];
  readonly #print: DailyFingerprint;
  readonly #recorder: Recorder;
  #given = 0;
  #fault: string | undefined;

  constructor(recording: Recording, data: GameData, options: ReplayOptions = {}) {
    const { systems = SYSTEMS, start = startGame } = options;
    this.#recording = recording;
    this.#data = data;
    this.#systems = systems;
    this.world = start(recording.settings, data);
    this.#print = new DailyFingerprint(this.world);
    this.#recorder = new Recorder(recording.settings);
  }

  /** Plays the next tick. False when the game is over, so that nothing was played. */
  tick(): boolean {
    if (this.#fault !== undefined) return false;
    const { ticks, fault } = this.#recording;
    // A game that ended with a fault is played one tick further, to meet that fault again.
    const last = fault === undefined ? ticks : ticks + 1;
    try {
      this.#giveCommands();
      if (this.world.tick >= last) return false;
      step(this.world, this.#data, [], this.#systems);
      const code = this.#print.afterStep(this.world);
      if (code !== undefined) this.#recorder.day(code);
      return true;
    } catch (error) {
      this.#fault = error instanceof Error ? error.message : String(error);
      return false;
    }
  }

  /** The recording of this replay, up to now. In a finished replay it equals the first one. */
  played(): Recording {
    return this.#recorder.upTo(this.world, this.#fault);
  }

  /** Between two ticks, as `GameHost` does it. */
  #giveCommands(): void {
    const { commands } = this.#recording;
    for (;;) {
      const next = commands[this.#given];
      if (!next || next.tick > this.world.tick) return;
      this.#given += 1;
      this.#recorder.command(this.world, next.command);
      applyCommands(this.world, [next.command]);
    }
  }
}

/** Plays a recorded game again to its end. */
export function playRecording(
  recording: Recording,
  data: GameData,
  options?: ReplayOptions,
): Recording {
  const replay = new Replay(recording, data, options);
  while (replay.tick());
  return replay.played();
}

/** Where a replay first differs from the game, or undefined when both came to the same. */
export function replayDifference(game: Recording, replay: Recording): string | undefined {
  const day = game.days.findIndex(
    (code, i) => replay.days[i] !== undefined && replay.days[i] !== code,
  );
  if (day >= 0) return `The replay is different from day ${day + 1} on.`;
  if (replay.fault !== game.fault) {
    if (replay.fault === undefined) return `The fault did not happen again: ${game.fault}`;
    return `The replay stopped on day ${dayOf(replay.ticks)}: ${replay.fault}`;
  }
  const same = replay.ticks === game.ticks && replay.days.length === game.days.length;
  if (same && replay.final === game.final) return undefined;
  return `The replay is different at its end, on day ${dayOf(game.ticks)}.`;
}

/** The first day is 1. */
const dayOf = (tick: number): number => Math.floor(tick / TICKS_PER_DAY) + 1;
