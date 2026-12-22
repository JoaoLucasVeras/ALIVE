import { describe, expect, it } from 'vitest';
import type { Fx } from './fx.ts';
import { add, div, fx, max, min, mul, percent, sub, toNumber } from './fx.ts';
import * as rng from '@alive/data/rng';

const raw = (value: number): Fx => value as Fx;

describe('fixed-point numbers', () => {
  it('stores thousandths', () => {
    expect(fx(1.5)).toBe(1500);
    expect(fx(-0.001)).toBe(-1);
    expect(fx(1.005)).toBe(1005);
    expect(toNumber(fx(7.2))).toBe(7.2);
  });

  it('refuses more than three decimals', () => {
    expect(() => fx(1.2345)).toThrow('at most three decimals');
    expect(() => fx(NaN)).toThrow(RangeError);
  });

  it('adds where ordinary numbers drift', () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(add(fx(0.1), fx(0.2))).toBe(fx(0.3));
    expect(sub(fx(0.3), fx(0.1))).toBe(fx(0.2));
  });

  it('rounds mul and div toward zero', () => {
    expect(mul(fx(1.5), fx(1.5))).toBe(fx(2.25));
    expect(mul(raw(1), raw(999))).toBe(0);
    expect(mul(raw(-1999), raw(1500))).toBe(-2998);
    expect(div(fx(2), fx(3))).toBe(666);
    expect(div(fx(-2), fx(3))).toBe(-666);
    expect(div(fx(2), fx(-3))).toBe(-666);
    expect(div(fx(-2), fx(-3))).toBe(666);
  });

  it('never produces negative zero', () => {
    for (const zero of [mul(raw(-1), raw(1)), div(raw(-1), fx(5)), sub(fx(0), fx(0)), fx(-0)]) {
      expect(Object.is(zero, 0)).toBe(true);
    }
  });

  it('takes whole percentages', () => {
    expect(percent(fx(10), 50)).toBe(fx(5));
    expect(percent(fx(1.5), 125)).toBe(1875);
    expect(() => percent(fx(10), 12.5)).toThrow('whole numbers');
  });

  it('picks the smaller and larger', () => {
    expect(min(fx(1), fx(-2))).toBe(fx(-2));
    expect(max(fx(1), fx(-2))).toBe(fx(1));
  });

  it('refuses results that are too large to be exact', () => {
    const largest = raw(Number.MAX_SAFE_INTEGER);
    expect(() => add(largest, raw(1))).toThrow('out of range');
    expect(() => mul(largest, fx(2))).toThrow('out of range');
    expect(() => div(largest, raw(1))).toThrow('out of range');
    expect(() => div(fx(1), fx(0))).toThrow('division by zero');
  });

  it('matches exact big-number arithmetic for 20,000 random pairs', () => {
    const stream = rng.createStream(1, 'fx test');
    const any = () => {
      const size = 10 ** (1 + rng.int(stream, 9));
      return rng.int(stream, size) - Math.trunc(size / 2);
    };
    for (let i = 0; i < 20_000; i++) {
      const a = any();
      const b = any() || 1;
      const product = Number((BigInt(a) * BigInt(b)) / 1000n);
      const quotient = Number((BigInt(a) * 1000n) / BigInt(b));
      if (mul(raw(a), raw(b)) !== product) expect.fail(`mul ${a} ${b}`);
      if (div(raw(a), raw(b)) !== quotient) expect.fail(`div ${a} ${b}`);
    }
    // Here the plain product is past 2^53, but the answer still fits.
    expect(mul(raw(9_000_000_000_001), raw(999_999))).toBe(
      Number((9_000_000_000_001n * 999_999n) / 1000n),
    );
  });
});
