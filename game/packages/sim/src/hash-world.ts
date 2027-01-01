import { canonical } from './canonical.ts';
import type { Halves } from './mixer.ts';
import { Mixer } from './mixer.ts';
import { TICKS_PER_DAY } from './step.ts';
import type { World } from './world.ts';

/**
 * A short fingerprint of the whole state at this moment. Equal worlds have equal fingerprints, and
 * one changed number anywhere always gives another one. Too slow for a tick of a large world: while a
 * game is played, use `DailyFingerprint`.
 */
export function hashWorld(world: World): string {
  const mixer = new Mixer();
  for (let part = 0; part < TICKS_PER_DAY; part++) addPart(mixer, world, part);
  return mixer.code;
}

/** The code of a day that is not over yet. */
export interface PrintSoFar {
  halves: Halves;
  nextTick: number;
}

/**
 * The fingerprint of each day, made a twentieth at a time so that no tick has much to do. Two
 * computers that play the same game get the same code every day. Each part is read right after its
 * own tick, so the code is not the one `hashWorld` gives at the end of the day.
 *
 * A value that differs after its part was read changes the code of the next day. Keep one of these
 * next to each world that is played, not in it.
 */
export class DailyFingerprint {
  #mixer: Mixer | undefined;
  #nextTick = 0;

  /**
   * Make it while a world is started or loaded. It reads the whole world once, because code runs
   * slowly the first time, and that would show in the first tick of the game. With `sofar` from the
   * save, it goes on in the middle of the day.
   */
  constructor(world: World, sofar?: PrintSoFar) {
    hashWorld(world);
    if (sofar?.nextTick !== world.tick + 1) return;
    this.#mixer = new Mixer(sofar.halves);
    this.#nextTick = sofar.nextTick;
  }

  /** What another one needs to go on in the middle of this day, for a save. */
  get sofar(): PrintSoFar | undefined {
    return this.#mixer && { halves: this.#mixer.halves, nextTick: this.#nextTick };
  }

  /**
   * Call it after every `step`. After the last tick of a day it returns the code of that day. A day
   * that it did not follow from its first tick, as after loading a save without `sofar`, has no code.
   */
  afterStep(world: World): string | undefined {
    const part = (world.tick - 1) % TICKS_PER_DAY;
    if (part === 0) this.#mixer = new Mixer();
    else if (world.tick !== this.#nextTick) this.#mixer = undefined;
    this.#nextTick = world.tick + 1;
    if (!this.#mixer) return undefined;
    addPart(this.#mixer, world, part);
    return part === TICKS_PER_DAY - 1 ? this.#mixer.code : undefined;
  }
}

/** Reads one of the twenty parts of a world: every twentieth row of each table, and the rest first. */
function addPart(mixer: Mixer, world: World, part: number): void {
  try {
    for (const [name, table] of Object.entries(world).sort(byName)) {
      if (Array.isArray(table)) {
        mixer.add(name);
        mixer.addPart(table, part, TICKS_PER_DAY);
      } else if (part === 0) {
        mixer.add(name);
        mixer.add(table);
      }
    }
  } catch (error) {
    // Slower, but it says where in the world the problem is.
    canonical(world);
    throw error;
  }
}

const byName = ([a]: [string, unknown], [b]: [string, unknown]): number => (a < b ? -1 : 1);
