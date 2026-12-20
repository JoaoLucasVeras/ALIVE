import { expect, it } from 'vitest';
import { decorate } from './decoration.ts';
import { sampleMap } from './sample-map.ts';

it('decorates the land as the mockup does', () => {
  const map = sampleMap();
  const { placed, walkers } = decorate(map);
  const count = (name: string): number => placed.filter((item) => item.name === name).length;
  const land = (terrain: string): number => map.regions.filter((r) => r.terrain === terrain).length;
  expect(count('mountain')).toBe(land('mountain') * 3);
  expect(count('hill')).toBe(land('hills') * 3);
  expect(count('grass')).toBe(land('plains') * 10);
  expect(count('tree')).toBeGreaterThanOrEqual(land('forest') * 22);
  // Eight more houses stand in Riverbend's second region.
  expect(count('house')).toBe(map.settlements.reduce((sum, s) => sum + s.houses, 0) + 8);
  expect(walkers.length).toBe(16 - 2 + 7 + 3 + 14 + 7 + 8);
});

it('puts everything in the same place every time', () => {
  expect(decorate(sampleMap())).toEqual(decorate(sampleMap()));
});
