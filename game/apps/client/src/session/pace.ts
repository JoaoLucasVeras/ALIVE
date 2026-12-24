import type { Speed } from '@alive/sim';

/** The time, in milliseconds, and a way to be called later. Tests use one of their own. */
export interface Clock {
  now(): number;
  /** Calls once. Returns a function that calls it off. */
  after(ms: number, call: () => void): () => void;
}

/** Between two ticks at normal speed: ten ticks a second, so a day takes two seconds. */
export const TICK_MS = 100;
/** Up to this much lost time is made up. After more, as when the computer slept, the game goes on. */
export const MOST_BEHIND_MS = 250;

/**
 * Calls `tick` at the chosen speed. When ticks come late it makes up for them, one at a time, so
 * that a message such as "pause" always gets in between.
 */
export class Pace {
  readonly #clock: Clock;
  readonly #tick: () => void;
  #speed: Speed = 0;
  /** When the next tick should come. */
  #due = 0;
  #callOff: (() => void) | undefined;

  constructor(clock: Clock, tick: () => void) {
    this.#clock = clock;
    this.#tick = tick;
  }

  get speed(): Speed {
    return this.#speed;
  }

  set speed(speed: Speed) {
    if (speed === this.#speed) return;
    this.#speed = speed;
    this.#due = this.#clock.now() + TICK_MS / speed;
    this.#wait();
  }

  #wait(): void {
    this.#callOff?.();
    this.#callOff = undefined;
    if (this.#speed === 0) return;
    const wait = Math.max(0, this.#due - this.#clock.now());
    this.#callOff = this.#clock.after(wait, () => {
      const now = this.#clock.now();
      if (now - this.#due > MOST_BEHIND_MS) this.#due = now;
      this.#due += TICK_MS / this.#speed;
      this.#tick();
      this.#wait();
    });
  }
}
