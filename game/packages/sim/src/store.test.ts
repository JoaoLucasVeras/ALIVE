import { expect, it } from 'vitest';
import { fx } from './fx.ts';
import { amountOf, createStore, putIn, takeOut } from './store.ts';

it('a store keeps its goods sorted, whatever comes first, and forgets what ran out', () => {
  const store = createStore(0);
  for (const good of ['wood', 'berries', 'fish', 'berries']) putIn(store, good, fx(2));
  putIn(store, 'clay', fx(0));
  expect(store.goods).toEqual([
    { good: 'berries', amount: 4000 },
    { good: 'fish', amount: 2000 },
    { good: 'wood', amount: 2000 },
  ]);
  expect(takeOut(store, 'fish', fx(5))).toBe(2000);
  expect(takeOut(store, 'fish', fx(5))).toBe(0);
  expect(takeOut(store, 'berries', fx(1))).toBe(1000);
  expect(amountOf(store, 'berries')).toBe(3000);
  expect(amountOf(store, 'fish')).toBe(0);
  expect(store.goods.map(({ good }) => good)).toEqual(['berries', 'wood']);
});

it('a store refuses less than nothing', () => {
  expect(() => putIn(createStore(0), 'wood', fx(-1))).toThrow(RangeError);
  expect(() => takeOut(createStore(0), 'wood', fx(-1))).toThrow(RangeError);
});
