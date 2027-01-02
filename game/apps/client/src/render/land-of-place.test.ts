import type { Cell } from '@alive/hex';
import { cellAt, cellToId, neighbours } from '@alive/hex';
import { beforeAll, describe, expect, it } from 'vitest';
import { carryOn, goesOnAfter } from './building-order.ts';
import { centre, HEX_UNITS } from './map-units.ts';
import { measureRivers } from './near-rivers.ts';
import { floorOf, landOf } from './place-floors.ts';
import { riverLines } from './rivers.ts';
import type { MapHome, MoreLand, RoadLink, SampleMap } from './sample-map.ts';
import type { Layout } from './settlement-layout.ts';
import { layoutOf } from './settlement-layout.ts';
import { streetsOf, withStreets } from './streets.ts';
import { wholeLand } from './whole-land.ts';

const houses = (count: number): string[] => new Array<string>(count).fill('house');
const VILLAGE = ['storehouse', 'farm', ...houses(22), 'tannery', 'farm', 'farm'];
const GROWN = [...VILLAGE, ...houses(14), 'smokehouse', 'farm', ...houses(3), 'storehouse'];

let land: SampleMap;
/** Places with dry ground beside them, each with the region it takes. */
let places: { cell: Cell; next: Cell }[];
beforeAll(() => {
  land = wholeLand(7, { size: 'small' });
  const groundOf = (cell: Cell): string =>
    land.regions[cellToId(land.size, cell)]?.terrain ?? 'water';
  const isDry = (cell: Cell): boolean => !['water', 'mountain'].includes(groundOf(cell));
  places = land.regions
    .filter(
      ({ cell: { col, row } }) =>
        col > 2 && row > 2 && row < land.size.rows - 3 && col < land.size.cols - 3,
    )
    .filter(({ cell }) => isDry(cell))
    .filter((_, i) => i % 40 === 0)
    .flatMap(({ cell }) => {
      const next = neighbours(cell).find(isDry);
      return next ? [{ cell, next }] : [];
    });
  expect(places.length).toBeGreaterThan(10);
});

const homeAt = (cell: Cell, buildings: string[], more?: MoreLand[]): MapHome => ({
  ...{ id: 1, name: 'Oakridge', civ: 0, tier: 'village', people: 120, first: false },
  ...{ regions: 1 + (more?.length ?? 0), cell, buildings, ...(more && { more }) },
});
const plan = ({ cell, next }: { cell: Cell; next: Cell }, buildings: string[]): Layout =>
  layoutOf(homeAt(cell, [...buildings], [{ cell: next, after: VILLAGE.length }]), land);
const sameCell = (a: Cell, b: Cell): boolean => a.col === b.col && a.row === b.row;
/** The region that a point of a layout lies in. */
const cellOf = (cell: Cell, { x, y }: { x: number; y: number }): Cell => {
  const fire = centre(cell);
  return cellAt({ x: (x + fire.x) * HEX_UNITS, y: (y + fire.y) * HEX_UNITS });
};

describe('a place on two regions', () => {
  it('leaves everything where it stood, when it takes land and when it builds there', () => {
    for (const place of places) {
      const one = layoutOf(homeAt(place.cell, [...VILLAGE]), land);
      const two = plan(place, VILLAGE);
      const spotsOf = (layout: Layout) =>
        [...layout.buildings, ...layout.fields].map(({ of, name, x, y }) => ({ of, name, x, y }));
      expect(spotsOf(two)).toEqual(spotsOf(one));
      const grown = plan(place, GROWN);
      expect(grown.buildings.slice(0, two.buildings.length)).toEqual(two.buildings);
      expect(grown.fields.slice(0, two.fields.length)).toEqual(two.fields);
    }
  });

  it('builds its next houses on the new land, until that is full', () => {
    let inside = 0;
    let all = 0;
    for (const place of places) {
      const grown = plan(place, GROWN);
      const later = grown.buildings.filter(({ of, name }) => of >= VILLAGE.length && name === 'hut');
      all += later.length;
      inside += later.filter(({ on }) => on === 1).length;
      const firstBack = later.findIndex(({ on }) => on === 0);
      // Once there is no room left, none goes there again.
      if (firstBack >= 0) expect(later.slice(firstBack).every(({ on }) => on === 0)).toBe(true);
    }
    expect(inside / all).toBeGreaterThan(0.7);
  });

  it('finds room for more houses than on one region', () => {
    const many = [...VILLAGE, ...houses(60)];
    const drawn = (layout: Layout): number => layout.buildings.length;
    let more = 0;
    for (const place of places) {
      const one = layoutOf(homeAt(place.cell, [...many]), land);
      const gained = drawn(plan(place, many)) - drawn(one);
      // Between hills and water the lane to the fire can cost as much room as there is to win.
      expect(gained).toBeGreaterThanOrEqual(0);
      more += gained;
    }
    expect(more / places.length).toBeGreaterThan(3);
  });

  it('keeps off rivers, the open middle and other buildings', () => {
    const toRiver = measureRivers(riverLines(land));
    for (const place of places) {
      const fire = centre(place.cell);
      const { buildings, middles } = plan(place, GROWN);
      const middle = middles[1] ?? { x: 0, y: 0 };
      for (const [i, { x, y, of }] of buildings.entries()) {
        expect(toRiver({ x: fire.x + x, y: fire.y + y })).toBeGreaterThan(9);
        if (of >= VILLAGE.length)
          expect(Math.hypot(x - middle.x, (y - middle.y) * 1.25)).toBeGreaterThan(13);
        for (const other of buildings.slice(0, i))
          expect(Math.hypot(x - other.x, (y - other.y) * 1.25)).toBeGreaterThan(20);
      }
    }
  });

  it('lays new fields outside its own land', () => {
    for (const place of places) {
      for (const field of plan(place, GROWN).fields.filter(({ of }) => of >= VILLAGE.length)) {
        const at = cellOf(place.cell, field);
        expect(sameCell(at, place.next) || sameCell(at, place.cell)).toBe(false);
      }
    }
  });
});

describe('where a place goes on building', () => {
  it('comes from the list of buildings, and stays once it is known', () => {
    expect(goesOnAfter([...VILLAGE], 0)).toBe(24);
    expect(goesOnAfter(houses(21), 0)).toBe(Infinity);
    expect(goesOnAfter(houses(42), 1)).toBe(42);
  });

  it('never puts something new under what stands there already', () => {
    const next = { col: 6, row: 5 };
    const cell = { col: 5, row: 5 };
    // It took the land late: thirty houses stand around the fire.
    const before = homeAt(cell, houses(30));
    const now = homeAt(cell, houses(30), [{ cell: next, after: goesOnAfter(houses(30), 0) }]);
    const taken = carryOn(before, now);
    expect(taken.more).toEqual([{ cell: next, after: 30 }]);
    const later = homeAt(cell, houses(33), [{ cell: next, after: 22 }]);
    expect(carryOn(taken, later).more).toEqual([{ cell: next, after: 30 }]);
  });

  it('waits for the usual number of houses when the land was taken early', () => {
    const more = (after: number): MoreLand[] => [{ cell: { col: 6, row: 5 }, after }];
    const cell = { col: 5, row: 5 };
    const taken = carryOn(homeAt(cell, houses(20)), homeAt(cell, houses(20), more(Infinity)));
    expect(taken.more?.[0]?.after).toBe(Infinity);
    const later = carryOn(taken, homeAt(cell, houses(24), more(22)));
    expect(later.more?.[0]?.after).toBe(22);
  });
});

describe('the streets of a place', () => {
  const a = { col: 5, row: 5 };
  const [b, c] = neighbours(a) as [Cell, Cell];

  it('join each region to an older one', () => {
    expect(streetsOf(land.size, { cell: a })).toEqual([]);
    const more = [b, c].map((cell) => ({ cell, after: 0 }));
    const streets = streetsOf(land.size, { cell: a, more });
    expect(streets.map(({ id }) => id)).toEqual(
      [b, c].map((cell) => -1 - cellToId(land.size, cell)),
    );
    for (const { from, to } of streets) expect([from, to].some((at) => sameCell(at, a))).toBe(true);
  });

  it('are left out where a road runs already', () => {
    const home = homeAt(a, [], [{ cell: b, after: 0 }]);
    const [street] = streetsOf(land.size, home) as [RoadLink];
    const road = { ...street, id: 4 };
    expect(withStreets(land.size, [road], [home])).toEqual([road]);
    expect(withStreets(land.size, [], [home])).toEqual([street]);
  });
});

it('treads one floor for all its land, inside the border', () => {
  const a = { col: 5, row: 5 };
  const [b] = neighbours(a) as [Cell];
  const own = landOf({ cell: a, more: [{ cell: b, after: 0 }] });
  const [loop, ...others] = floorOf(own);
  expect(others).toEqual([]);
  for (const { x, y } of loop ?? []) {
    const at = cellAt({ x: x * HEX_UNITS, y: y * HEX_UNITS });
    expect(own.some((cell) => sameCell(cell, at))).toBe(true);
  }
});
