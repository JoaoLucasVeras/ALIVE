import { expect, it } from 'vitest';
import { decorate } from './decoration.ts';
import { centre } from './map-units.ts';
import { campMap, townsMap } from './sample-map.ts';
import { LOOKS, personAt } from './sprites/people.ts';

it('decorates the land as the mockup does', () => {
  const map = townsMap();
  const { placed, houses, walkers } = decorate(map);
  const count = (name: string): number => placed.filter((item) => item.name === name).length;
  const land = (terrain: string): number => map.regions.filter((r) => r.terrain === terrain).length;
  expect(count('mountain')).toBe(land('mountain') * 3);
  expect(count('hill')).toBe(land('hills') * 3);
  expect(count('grass')).toBe(land('plains') * 10);
  expect(count('tree')).toBeGreaterThanOrEqual(land('forest') * 22);
  // Eight more houses stand in Riverbend's second region.
  expect(houses.length).toBe(map.settlements.reduce((sum, s) => sum + s.houses, 0) + 8);
  expect(walkers.length).toBe(16 - 2 + 7 + 3 + 14 + 7 + 8);
});

it('puts everything in the same place every time', () => {
  expect(decorate(campMap())).toEqual(decorate(campMap()));
});

it('keeps trees out of the camp and out of homes', () => {
  const camp = campMap();
  const fire = centre(camp.camp?.cell ?? { col: 0, row: 0 });
  const near = (map: typeof camp, at: { x: number; y: number }, room: number): number =>
    decorate(map).placed.filter(
      ({ name, x, y }) => name === 'tree' && Math.hypot(x - at.x, y - at.y) < room,
    ).length;
  expect(near(camp, fire, 46)).toBe(0);
  for (const house of decorate(townsMap()).houses) expect(near(townsMap(), house, 13)).toBe(0);
});

it('draws ten people and a visitor, standing still or in mid step', () => {
  expect(LOOKS.length).toBe(11);
  expect(personAt(3, undefined)).toBe('person:3:0');
  expect(personAt(3, Math.PI / 2)).toBe('person:3:5');
  expect(personAt(3, -Math.PI / 2)).toBe('person:3:5');
});
