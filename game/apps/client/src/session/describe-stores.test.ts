import type { Settlement, Store } from '@alive/sim';
import { createSettlement, fx } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { describeStores, StoreHistory } from './describe-stores.ts';

const store = (goods: Record<string, number>, id = 0): Store => ({
  id,
  goods: Object.entries(goods)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([good, amount]) => ({ good, amount: fx(amount) })),
});
const home = (foodGroups: Settlement['foodGroups'] = []): Settlement => ({
  ...createSettlement(0, 0, 5),
  foodGroups,
});
/** What the boxes say after these amounts, one for each day. */
function after(...days: Record<string, number>[]) {
  const history = new StoreHistory();
  days.forEach((goods, day) => history.note(day, [store(goods)]));
  return describeStores([store(days.at(-1) ?? {})], [home()], history) ?? [];
}

describe('the store boxes of the top bar', () => {
  it('add up what all places have, rounded down, and count the food groups', () => {
    const stores = [
      store({ berries: 20.4, game: 3.5, wood: 7.9, hides: 2 }),
      store({ wood: 2, flint_tools: 1.5, bronze_tools: 1 }, 1),
    ];
    expect(describeStores(stores, [home(['protein']), home(['protein', 'extras'])])).toEqual([
      { id: 'food', name: 'Food', amount: 23, foodGroups: 2 },
      { id: 'wood', name: 'Wood', amount: 9 },
      { id: 'tools', name: 'Tools', amount: 2 },
    ]);
  });

  it('are left out without a store, and food shows also when there is none', () => {
    expect(describeStores([], [home()])).toBeUndefined();
    expect(describeStores([store({})], [home()])).toMatchObject([{ id: 'food', amount: 0 }]);
  });

  it('say when food runs out if it goes on as in the last five days', () => {
    const falling = [60, 50, 40, 30, 25, 20].map((berries) => ({ berries }));
    expect(after(...falling)[0]?.daysLeft).toBe(2);
    expect(after(...falling.slice(1))[0]).not.toHaveProperty('daysLeft');
    expect(after(...[...falling].reverse())[0]).not.toHaveProperty('daysLeft');
  });

  it('say that the last tool is gone, and nothing about wood that was built with', () => {
    const days = [5, 4, 3, 2, 1, 0].map((n) => ({ berries: 9, flint_tools: n, wood: n }));
    expect(after(...days)).toEqual([
      { id: 'food', name: 'Food', amount: 9, foodGroups: 0 },
      { id: 'tools', name: 'Tools', amount: 0, daysLeft: 0 },
    ]);
  });

  it('count each day once', () => {
    const history = new StoreHistory();
    for (let i = 0; i < 9; i++) history.note(1, [store({ berries: 50 - i })]);
    expect(history.lossOf(0)).toBe(0);
  });
});
