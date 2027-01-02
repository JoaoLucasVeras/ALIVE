import type { Point } from '@alive/hex';
import { cellToId, distance } from '@alive/hex';
import { beforeAll, describe, expect, it } from 'vitest';
import { lookOf } from './building-looks.ts';
import { decorate } from './decoration.ts';
import { centre } from './map-units.ts';
import { measureRivers } from './near-rivers.ts';
import { groundAt } from './nature.ts';
import { placePatches } from './patches.ts';
import { regionsAround } from './changes.ts';
import { riverLines } from './rivers.ts';
import type { MapHome, SampleMap, SampleRegion, Terrain } from './sample-map.ts';
import type { Layout } from './settlement-layout.ts';
import { layoutOf } from './settlement-layout.ts';
import { wholeLand } from './whole-land.ts';

const houses = (count: number): string[] => new Array<string>(count).fill('house');
const WORKSHOPS = ['knappers_hut', 'weaver_hut', 'tannery', 'smokehouse', 'charcoal_kiln'];
const GROWN = ['house', 'storehouse', ...WORKSHOPS, 'farm', ...houses(20), 'farm'];

let land: SampleMap;
/** Every fortieth region where people could live. */
let places: SampleRegion[];
beforeAll(() => {
  land = wholeLand(7, { size: 'small' });
  const dry = land.regions.filter(
    ({ terrain, cell }) =>
      terrain !== 'water' &&
      terrain !== 'mountain' &&
      cell.row > 1 &&
      cell.col > 1 &&
      cell.row < land.size.rows - 2 &&
      cell.col < land.size.cols - 2,
  );
  places = dry.filter((_, i) => i % 40 === 0);
});

const homeIn = ({ cell }: SampleRegion, buildings: string[], first = false): MapHome => ({
  ...{ id: 1, name: 'Oakridge', civ: 0, tier: 'camp', people: 10, regions: 1 },
  ...{ cell, first, buildings },
});
const plan = (region: SampleRegion, buildings: string[], first = false): Layout =>
  layoutOf(homeIn(region, buildings, first), land);
/** The ground under a point of a layout. */
function under(region: SampleRegion, { x, y }: Point): Terrain | undefined {
  const middle = centre(region.cell);
  const at = { x: middle.x + x, y: middle.y + y };
  const near = [region, ...regionsAround(land, region.cell)].flatMap((each) => each ?? []);
  const away = ({ cell }: SampleRegion): number =>
    Math.hypot(centre(cell).x - at.x, centre(cell).y - at.y);
  const here = near.reduce((best, each) => (away(each) < away(best) ? each : best));
  const around = regionsAround(land, here.cell).map((other) => other?.terrain);
  return groundAt(at, here.terrain, placePatches(here, around));
}

describe('the layout of a place', () => {
  it('never moves what stands there when something new is built', () => {
    for (const region of places) {
      for (const first of [true, false]) {
        const grown = plan(region, GROWN, first);
        for (const count of [1, 5, 9, 17]) {
          const { buildings, fields } = plan(region, GROWN.slice(0, count), first);
          expect(grown.buildings.slice(0, buildings.length)).toEqual(buildings);
          expect(grown.fields.slice(0, fields.length)).toEqual(fields);
        }
      }
    }
  });

  it('is the same every time, and differs between places', () => {
    const [a, b] = places as [SampleRegion, SampleRegion];
    expect(plan(a, [...GROWN])).toEqual(plan(a, [...GROWN]));
    expect(plan(a, [...GROWN]).buildings).not.toEqual(plan(b, [...GROWN]).buildings);
  });

  it('draws one hut for each house, and every workshop once', () => {
    let short = 0;
    for (const region of places) {
      const names = plan(region, GROWN).buildings.map(({ name }) => name);
      if (names.length < GROWN.length - 2) short += 1;
      else expect(names.filter((name) => name === 'hut')).toHaveLength(21);
    }
    // Only a place squeezed in between water and mountains may run out of room.
    expect(short / places.length).toBeLessThan(0.05);
  });

  it('keeps buildings off water, mountains and rivers, and apart from each other', () => {
    const toRiver = measureRivers(riverLines(land));
    for (const region of places) {
      const { buildings } = plan(region, GROWN);
      const middle = centre(region.cell);
      buildings.forEach((building, i) => {
        expect(['water', 'mountain']).not.toContain(under(region, building));
        const at = { x: middle.x + building.x, y: middle.y + building.y };
        expect(toRiver(at)).toBeGreaterThan(9);
        for (const other of buildings.slice(0, i)) {
          const apart = Math.hypot(building.x - other.x, (building.y - other.y) * 1.25);
          expect(apart).toBeGreaterThan(20);
        }
      });
    }
  });

  it('lays fields on the plains next door, where there are any', () => {
    let onPlains = 0;
    for (const region of places) {
      const around = regionsAround(land, region.cell);
      if (!around.every((other) => other?.terrain === 'plains')) continue;
      const { fields } = plan(region, ['farm', 'farm']);
      if (fields.length > 0 && fields.every((field) => under(region, field) === 'plains')) {
        onPlains += 1;
        expect(fields).toHaveLength(6);
        for (const { x, y } of fields) expect(Math.hypot(x, y)).toBeGreaterThan(60);
      }
    }
    expect(onPlains).toBeGreaterThan(0);
  });

  it('puts a workshop on the side of the ground it works with', () => {
    const [region] = places as [SampleRegion];
    const from = centre(region.cell);
    for (const [workshop, terrain] of [
      ['charcoal_kiln', 'forest'],
      ['knappers_hut', 'hills'],
      ['smokehouse', 'water'],
    ] as const) {
      for (const [edge, across] of regionsAround(land, region.cell).entries()) {
        // Nothing but plains, except across one edge.
        const regions = land.regions.map(({ cell }): SampleRegion => ({
          ...{ cell, owner: undefined, fog: 'clear', patches: [], rivers: [] },
          terrain: cell === across?.cell ? terrain : 'plains',
        }));
        const [built] = layoutOf(homeIn(region, [workshop]), { ...land, regions }).buildings;
        const to = centre(across?.cell ?? region.cell);
        const side = (built?.x ?? 0) * (to.x - from.x) + (built?.y ?? 0) * (to.y - from.y);
        expect(side, `${workshop}, edge ${edge}`).toBeGreaterThan(0);
      }
    }
  });

  it('gives the first camp the two huts of mockup 0.1 before any others', () => {
    const [region] = places as [SampleRegion];
    const { buildings } = plan(region, ['storehouse', ...houses(3)], true);
    expect(buildings.slice(1, 3)).toEqual([
      { of: 1, on: 0, name: 'hut', x: -34, y: -50, size: 1 },
      { of: 2, on: 0, name: 'hut', x: 26, y: -56, size: 1 },
    ]);
    expect(buildings[3]?.size).toBeLessThan(1);
  });

  it('leaves room for a building without a look, and draws nothing there', () => {
    const [region] = places as [SampleRegion];
    expect(lookOf('bakery').name).toBeUndefined();
    const { buildings, kept } = plan(region, ['bakery', 'house']);
    expect(buildings).toHaveLength(1);
    expect(kept).toHaveLength(2);
    expect(buildings).not.toEqual(plan(region, ['house']).buildings);
  });

  it('clears the trees where something was built, near and far', () => {
    const region = places.find(({ terrain }) => terrain === 'forest');
    if (!region) throw new Error('No forest');
    const home = homeIn(region, GROWN);
    const after = decorate({ ...land, homes: [home] });
    const { x, y } = centre(region.cell);
    const near = land.regions.filter(({ cell }) => distance(cell, region.cell) <= 2);
    for (const look of ['near', 'far'] as const) {
      const trees = near.flatMap(after[look]).filter(({ name }) => name !== 'grass');
      for (const building of layoutOf(home, land).buildings) {
        for (const tree of trees) {
          const away = Math.hypot(tree.x - x - building.x, tree.y - 6 - y - building.y);
          expect(away).toBeGreaterThan(7);
        }
      }
    }
    expect(land.regions[cellToId(land.size, region.cell)]).toBe(region);
  });
});
