import type { Workers } from '@alive/sim';
import { expect, it } from 'vitest';
import { DESIGN } from '../session/design-data.ts';
import { countsOf, drawnOf, REST } from './crowd-counts.ts';
import { hasLook } from './job-looks.ts';

const gather = (resource: string, workers: number): Workers => ({
  kind: 'gather',
  resource,
  workers,
});
const sum = (numbers: number[]): number => numbers.reduce((a, b) => a + b, 0);

it('draws everybody up to 30 people, then one more for every five, and never more than 60', () => {
  expect([0, 10, 30, 31, 35, 80, 180, 5000].map(drawnOf)).toEqual([0, 10, 30, 30, 31, 40, 60, 60]);
});

it('draws exactly the numbers in a small place', () => {
  const counts = countsOf(24, [gather('wood', 5), gather('fish', 1), { kind: 'haul', workers: 3 }]);
  expect(counts).toEqual([
    { key: 'wood', real: 5, drawn: 5 },
    { key: 'fish', real: 1, drawn: 1 },
    { key: 'haul', real: 3, drawn: 3 },
    { key: REST, real: 15, drawn: 15 },
  ]);
});

it('keeps the mix of jobs in a large place, and leaves no job out', () => {
  const counts = countsOf(1000, [gather('wood', 300), gather('grain', 299), gather('clay', 1)]);
  expect(sum(counts.map(({ drawn }) => drawn))).toBe(60);
  expect(counts.find(({ key }) => key === 'clay')?.drawn).toBe(1);
  for (const { real, drawn } of counts) expect(Math.abs(drawn - real * 0.06)).toBeLessThan(1.5);
});

it('has a look for every job of the Stone era', () => {
  const stone = new Set(DESIGN.buildings.filter(({ era }) => era === 'stone').map(({ id }) => id));
  const recipes = DESIGN.recipes.filter(({ building }) => building && stone.has(building));
  expect(recipes.length).toBeGreaterThan(4);
  const gathered = ['berries', 'wild_grain', 'grain', 'wood', 'game', 'fish', 'stone', 'clay'];
  const all = [...recipes.map(({ id }) => id), ...gathered, 'reeds', 'haul', 'learn', REST];
  expect(all.filter((key) => !hasLook(key))).toEqual([]);
});
