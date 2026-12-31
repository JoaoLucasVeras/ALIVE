import { expect, it } from 'vitest';
import { decorate } from './decoration.ts';
import { centre } from './map-units.ts';
import { campMap, openingMap, townsMap } from './sample-map.ts';
import { LOOKS, personAt } from './sprites/people.ts';

it('puts as much on the land as the mockup does', () => {
  const map = townsMap();
  const { near, houses, walkers } = decorate(map);
  const placed = map.regions.flatMap(near);
  const count = (kind: string): number => placed.filter(({ name }) => name.startsWith(kind)).length;
  const land = (terrain: string): number => map.regions.filter((r) => r.terrain === terrain).length;
  expect(count('peak')).toBe(land('mountain') * 3);
  expect(count('hill')).toBe(land('hills') * 3);
  expect(count('grass')).toBe(land('plains') * 10);
  expect(count('leafy') + count('fir')).toBeGreaterThanOrEqual(land('forest') * 22);
  // Eight more houses stand in Riverbend's second region.
  expect(houses.length).toBe(map.settlements.reduce((sum, s) => sum + s.houses, 0) + 8);
  expect(walkers.length).toBe(16 - 2 + 7 + 3 + 14 + 7 + 8);
});

it('puts everything in the same place every time', () => {
  const all = (): unknown => campMap().regions.flatMap(decorate(campMap()).near);
  expect(all()).toEqual(all());
});

it('keeps trees out of the camp and out of homes', () => {
  const camp = campMap();
  const fire = centre(camp.homes[0]?.cell ?? { col: 0, row: 0 });
  const near = (map: typeof camp, at: { x: number; y: number }, room: number): number =>
    map.regions
      .flatMap(decorate(map).near)
      .filter(
        ({ name, x, y }) =>
          /^(leafy|fir)/.test(name) && Math.hypot(x - at.x, y - 6 - at.y) < room - 0.01,
      ).length;
  expect(near(camp, fire, 46)).toBe(0);
  const valley = openingMap();
  expect(valley.homes).toEqual([]);
  expect(near(valley, centre(valley.campToCome ?? { col: 0, row: 0 }), 46)).toBe(0);
  // Every home has its own room, the first one more.
  const forest = camp.regions.filter(({ terrain }) => terrain === 'forest');
  const [home] = camp.homes;
  if (!home) throw new Error('No camp');
  const homes = forest.map(({ cell }, id) => ({ ...home, id, cell, first: false }));
  for (const { cell } of homes) {
    expect(near(camp, centre(cell), 46)).toBeGreaterThan(0);
    expect(near({ ...camp, homes }, centre(cell), 46)).toBe(0);
  }
  for (const house of decorate(townsMap()).houses) expect(near(townsMap(), house, 13)).toBe(0);
});

it('draws ten people and three visitors, standing still or in mid step', () => {
  expect(LOOKS.length).toBe(13);
  expect(personAt(3, undefined)).toBe('person:3:0');
  expect(personAt(3, Math.PI / 2)).toBe('person:3:5');
  expect(personAt(3, -Math.PI / 2)).toBe('person:3:5');
});
