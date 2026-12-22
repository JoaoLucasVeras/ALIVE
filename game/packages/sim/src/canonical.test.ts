import { describe, expect, it } from 'vitest';
import { canonical } from './canonical.ts';
import { fnv1a64 } from '@alive/data/hash';

describe('fnv1a64', () => {
  it.each([
    ['', 'cbf29ce484222325'],
    ['a', 'af63dc4c8601ec8c'],
    ['foobar', '85944171f73967e8'],
    ['ALIVE'.repeat(50), 'a97e3b0d158b53bf'],
  ])('matches the published algorithm for %j', (text, expected) => {
    expect(fnv1a64(text)).toBe(expected);
  });
});

describe('canonical text', () => {
  it('does not depend on the order fields were added', () => {
    expect(canonical({ b: 1, a: [true, null, 'x'] })).toBe('{"a":[true,null,"x"],"b":1}');
    expect(canonical({ a: [true, null, 'x'], b: 1 })).toBe('{"a":[true,null,"x"],"b":1}');
  });

  it('writes names in any language as ASCII', () => {
    const text = canonical('São 文明 🏛');
    expect(text).toMatch(/^[\x20-\x7e]+$/);
    expect(JSON.parse(text)).toBe('São 文明 🏛');
  });

  it.each([
    ['a fraction', { stores: { wood: 1.5 } }, 'world.stores.wood is not a whole number'],
    ['not a number', { a: NaN }, 'world.a is not a whole number'],
    ['a missing value', { a: undefined }, 'world.a is not plain data'],
    ['a map', { a: new Map() }, 'world.a is not plain data'],
    ['a gap in a list', { a: new Array(1) }, 'world.a[0] is not plain data'],
    ['rows out of order', { a: [{ id: 2 }, { id: 1 }] }, 'world.a is not sorted by id'],
    ['the same id twice', { a: [{ id: 1 }, { id: 1 }] }, 'world.a is not sorted by id'],
  ])('refuses %s', (_name, value, message) => {
    expect(() => canonical(value)).toThrow(message);
  });
});
