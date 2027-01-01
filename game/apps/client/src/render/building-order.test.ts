import type { Settlement } from '@alive/sim';
import { fx } from '@alive/data/fx';
import { expect, it } from 'vitest';
import { beginOrder, carryOn } from './building-order.ts';
import type { MapHome } from './sample-map.ts';

const site = (building: string, work: number): Settlement['sites'][number] => ({
  building,
  work: fx(work),
  stopped: null,
});
const home = (finished: string[], ...sites: Settlement['sites']): MapHome => ({
  ...{ id: 1, name: 'Oakridge', civ: 0, tier: 'camp', people: 10, regions: 1, first: false },
  cell: { col: 1, row: 1 },
  ...beginOrder(finished, sites),
});

it('shows a building once its work begins, and how far it is', () => {
  const plan = home(['storehouse'], site('house', 1.5), site('tannery', 0), site('farm', 1));
  expect(plan.buildings).toEqual(['storehouse', 'house', 'farm']);
  expect(plan.underway).toEqual([
    { at: 1, done: 0.5 },
    { at: 2, done: 0.2 },
  ]);
  expect(home(['house'])).not.toHaveProperty('underway');
});

it('keeps the order when a building that was begun later is finished earlier', () => {
  const first = home(['house'], site('tannery', 1));
  const second = carryOn(first, home(['house'], site('house', 1), site('tannery', 2)));
  expect(second.buildings).toEqual(['house', 'tannery', 'house']);
  expect(second.underway).toEqual([
    { at: 1, done: 0.4 },
    { at: 2, done: 1 / 3 },
  ]);
  const third = carryOn(second, home(['house', 'house'], site('tannery', 3)));
  expect(third.buildings).toBe(second.buildings);
  expect(third.underway).toEqual([{ at: 1, done: 0.6 }]);
  const last = carryOn(third, home(['house', 'house', 'tannery', 'farm']));
  expect(last.buildings).toEqual(['house', 'tannery', 'house', 'farm']);
  expect(last).not.toHaveProperty('underway');
});

it('begins again when something is gone', () => {
  const before = home(['house', 'tannery'], site('farm', 1));
  expect(carryOn(before, home(['tannery'])).buildings).toEqual(['tannery']);
  expect(carryOn(before, home(['house', 'tannery'])).buildings).toEqual(['house', 'tannery']);
});
