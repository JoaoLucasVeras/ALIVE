import type { Fx } from './fx.ts';
import { SCALE } from './fx.ts';
import { fnv1a64 } from './hash.ts';

/**
 * Seeded random numbers (the sfc32 generator). A stream is four 32-bit whole numbers kept in the
 * world, so saving the world also saves its luck. Every function below advances the stream.
 */
export type RngStream = [a: number, b: number, c: number, counter: number];

/** Separate streams, so more use of one never changes what the others give. */
export const STREAM_NAMES = ['ai', 'events', 'map'] as const;
export type StreamName = (typeof STREAM_NAMES)[number];
export type RngStreams = Record<StreamName, RngStream>;

export function createStream(seed: number, name: string): RngStream {
  if (!Number.isSafeInteger(seed) || seed < 0) {
    throw new RangeError(`A seed is a whole number from 0: ${seed}`);
  }
  const start = fnv1a64(`${seed}:${name}`);
  const stream: RngStream = [0, parseInt(start.slice(8), 16), parseInt(start.slice(0, 8), 16), 1];
  // The first numbers still look like the seed, so they are thrown away.
  for (let i = 0; i < 12; i++) next(stream);
  return stream;
}

export function createStreams(seed: number): RngStreams {
  return {
    ai: createStream(seed, 'ai'),
    events: createStream(seed, 'events'),
    map: createStream(seed, 'map'),
  };
}

/** The next raw number, from 0 to 2^32 - 1. */
export function next(stream: RngStream): number {
  const [a, b, c, counter] = stream;
  const result = (a + b + counter) >>> 0;
  stream[0] = (b ^ (b >>> 9)) >>> 0;
  stream[1] = (c + (c << 3)) >>> 0;
  stream[2] = (((c << 21) | (c >>> 11)) + result) >>> 0;
  stream[3] = (counter + 1) >>> 0;
  return result;
}

/** A whole number from 0 up to, but not including, `max`. Every number is equally likely. */
export function int(stream: RngStream, max: number): number {
  if (!Number.isInteger(max) || max < 1 || max > 2 ** 32) {
    throw new RangeError(`int needs a whole number from 1 to 2^32: ${max}`);
  }
  const fair = 2 ** 32 - (2 ** 32 % max);
  let value = next(stream);
  while (value >= fair) value = next(stream);
  return value % max;
}

/** True with the given probability: `chance(stream, fx(0.25))` is true one time in four. */
export function chance(stream: RngStream, probability: Fx): boolean {
  return int(stream, SCALE) < probability;
}

export function pick<T>(stream: RngStream, items: readonly T[]): T {
  if (items.length === 0) throw new RangeError('pick needs at least one item');
  return items[int(stream, items.length)] as T;
}

/** A shuffled copy. The original list is not changed. */
export function shuffle<T>(stream: RngStream, items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = int(stream, i + 1);
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return result;
}
