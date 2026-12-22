import { describe, expect, it } from 'vitest';
import { fx } from './fx.ts';
import * as rng from './rng.ts';

const take = (stream: rng.RngStream, count: number): number[] =>
  Array.from({ length: count }, () => rng.next(stream));

describe('seeded random numbers', () => {
  // Worked out by a separate version of the generator, written in Python.
  it.each([
    ['map', [349482051, 2720116702, 2720356902, 131285844, 1233473456]],
    ['events', [1242286090, 4291055833, 2448329974, 1139893976, 4282504068]],
    ['ai', [2432859196, 903125523, 3725017058, 921009382, 663637673]],
  ] as const)('gives the known sequence for seed 42, stream %s', (name, expected) => {
    expect(take(rng.createStream(42, name), 5)).toEqual(expected);
  });

  it('gives a different sequence for a different seed', () => {
    expect(take(rng.createStream(43, 'map'), 5)).not.toEqual(take(rng.createStream(42, 'map'), 5));
  });

  it('keeps streams independent', () => {
    const streams = rng.createStreams(42);
    take(streams.map, 1000);
    expect(take(streams.ai, 5)).toEqual(take(rng.createStream(42, 'ai'), 5));
  });

  it('continues exactly after being saved as JSON', () => {
    const stream = rng.createStream(7, 'map');
    take(stream, 100);
    const loaded = JSON.parse(JSON.stringify(stream)) as rng.RngStream;
    expect(take(loaded, 100)).toEqual(take(stream, 100));
  });

  it('rolls every number about equally often', () => {
    const stream = rng.createStream(1, 'dice');
    const rolls = Array.from({ length: 60_000 }, () => rng.int(stream, 6));
    for (const face of [0, 1, 2, 3, 4, 5]) {
      const count = rolls.filter((roll) => roll === face).length;
      expect(Math.abs(count - 10_000)).toBeLessThan(500);
    }
  });

  it('follows the given chance', () => {
    const stream = rng.createStream(1, 'chance');
    let hits = 0;
    for (let i = 0; i < 40_000; i++) if (rng.chance(stream, fx(0.25))) hits += 1;
    expect(Math.abs(hits - 10_000)).toBeLessThan(500);
    expect(rng.chance(stream, fx(0))).toBe(false);
    expect(rng.chance(stream, fx(1))).toBe(true);
  });

  it('shuffles a copy and keeps every item', () => {
    const stream = rng.createStream(1, 'cards');
    const cards = Array.from({ length: 20 }, (_, i) => i);
    const shuffled = rng.shuffle(stream, cards);
    expect(cards[0]).toBe(0);
    expect(shuffled).not.toEqual(cards);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(cards);
    expect(cards).toContain(rng.pick(stream, cards));
  });

  it('refuses requests that make no sense', () => {
    const stream = rng.createStream(1, 'bad');
    expect(() => rng.int(stream, 0)).toThrow(RangeError);
    expect(() => rng.int(stream, 1.5)).toThrow(RangeError);
    expect(() => rng.pick(stream, [])).toThrow('at least one item');
    expect(() => rng.createStream(-1, 'bad')).toThrow('seed');
  });
});
