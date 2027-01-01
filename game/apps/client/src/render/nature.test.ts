import type { Point } from '@alive/hex';
import { describe, expect, it } from 'vitest';
import { regionsAround } from './changes.ts';
import { decorate } from './decoration.ts';
import { centre } from './map-units.ts';
import { farNatureOf } from './far-nature.ts';
import type { Ground, Wild } from './nature.ts';
import { groundAt, natureOf, treesLeft } from './nature.ts';
import { measureRivers } from './near-rivers.ts';
import { placePatches } from './patches.ts';
import { riverLines } from './rivers.ts';
import type { MapHome, SampleMap, SampleRegion, Terrain } from './sample-map.ts';
import { wholeLand } from './whole-land.ts';

const cell = { col: 5, row: 6 };
const open: Ground = { patches: [], toRiver: () => Infinity, reeds: true };
const region = (terrain: Terrain, more: Partial<SampleRegion> = {}): SampleRegion => ({
  cell,
  terrain,
  owner: undefined,
  fog: 'clear',
  ...more,
});
const count = (placed: readonly Wild[], kind: string): number =>
  placed.filter((each) => each.kind === kind).length;

const world = wholeLand(7, { size: 'small' });
const toRiver = measureRivers(riverLines(world));
const land = world.regions.map((here) => {
  const around = regionsAround(world, here.cell).map((other) => other?.terrain);
  const ground = { patches: placePatches(here, around), toRiver, reeds: true };
  return { here, ground, ...natureOf(here, ground), far: farNatureOf(here, world, toRiver) };
});

/** The ground each thing belongs on. */
const GROWS_ON: Partial<Record<Wild['kind'], readonly Terrain[]>> = {
  tree: ['forest', 'plains', 'wetland'],
  snowTree: ['forest', 'plains', 'wetland', 'tundra'],
  palm: ['desert'],
  reeds: ['wetland'],
  grass: ['plains'],
};

const isPeak = ({ kind }: Wild): boolean => kind === 'hill' || kind === 'mountain';

describe('what stands on a generated world', () => {
  it('stands on its own kind of ground', () => {
    let seen = 0;
    for (const { here, ground, grass, standing } of land) {
      for (const each of [...grass, ...standing]) {
        const kinds = GROWS_ON[each.kind];
        if (!kinds) continue;
        seen++;
        expect(kinds).toContain(groundAt(each, here.terrain, ground.patches));
      }
    }
    expect(seen).toBeGreaterThan(5000);
  });

  it('keeps clear of rivers', () => {
    for (const { grass, standing, far } of land) {
      for (const each of grass) expect(toRiver(each)).toBeGreaterThan(8);
      for (const { kind, x, y } of standing.filter((each) => !isPeak(each))) {
        expect(toRiver({ x, y }), kind).toBeGreaterThan(17);
      }
      for (const { x, y } of far.filter((each) => !isPeak(each))) {
        expect(toRiver({ x, y })).toBeGreaterThan(17);
      }
      for (const { x, y, size } of [...standing, ...far].filter(isPeak)) {
        for (const side of [-23, 0, 27]) {
          expect(toRiver({ x: x + side * size, y: y + 8 * size })).toBeGreaterThan(8);
        }
      }
    }
  });

  it('gives nearly every hill and mountain region a peak', () => {
    const kind = (terrain?: Terrain): string => (terrain === 'hills' ? 'hill' : 'mountain');
    const high = land.filter(({ here }) => here.terrain === 'hills' || here.terrain === 'mountain');
    const without = (seen: 'standing' | 'far'): number =>
      high.filter((each) => count(each[seen], kind(each.here.terrain)) === 0).length;
    expect(high.length).toBeGreaterThan(50);
    expect(without('standing') / high.length).toBeLessThan(0.02);
    expect(without('far') / high.length).toBeLessThan(0.02);
  });

  it('puts trees in patches of forest', () => {
    const patched = land.filter(
      ({ here }) => here.terrain === 'hills' && here.patches?.some((p) => p.terrain === 'forest'),
    );
    expect(patched.length).toBeGreaterThan(10);
    const wooded = patched.filter(
      ({ standing }) => count(standing, 'tree') + count(standing, 'snowTree') > 0,
    );
    expect(wooded.length / patched.length).toBeGreaterThan(0.95);
  });

  it('puts snow on the trees of cold regions only', () => {
    for (const { here, standing } of land) {
      if (here.climate === 'cold') expect(count(standing, 'tree')).toBe(0);
      else if (here.terrain === 'forest' && !here.patches?.length) {
        expect(count(standing, 'snowTree')).toBe(0);
      }
    }
  });
});

describe('a forest that is cut', () => {
  const trees = (wood?: number): Point[] =>
    natureOf(region('forest', wood === undefined ? {} : { wood }), open).standing;

  it('has trees for the wood that is left', () => {
    expect(trees()).toHaveLength(22);
    expect(trees(1)).toHaveLength(22);
    expect(trees(0.5)).toHaveLength(11);
    expect(trees(0.001)).toHaveLength(1);
    expect(trees(0)).toHaveLength(0);
  });

  it('loses groves seen from far away, too', () => {
    const groves = (wood: number): number =>
      world.regions
        .filter(({ terrain }) => terrain === 'forest')
        .flatMap((here) => farNatureOf({ ...here, wood }, world, () => Infinity)).length;
    const full = groves(1);
    expect(groves(0.5) / full).toBeGreaterThan(0.4);
    expect(groves(0.5) / full).toBeLessThan(0.6);
    expect(groves(0)).toBe(0);
  });

  it('loses trees while the others stay where they are', () => {
    const full = trees(1);
    for (const tree of trees(0.4)) expect(full).toContainEqual(tree);
  });

  it('keeps every other thing on the region', () => {
    const plains = natureOf(region('plains', { wood: 0 }), open);
    expect(plains).toEqual(natureOf(region('plains'), open));
    expect(treesLeft(region('forest', { wood: 2 }))).toBe(22);
  });
});

describe('the camp', () => {
  it('has room for its own trees, bushes and huts on real land', () => {
    const at = land.find(({ here }) => here.terrain === 'forest')?.here.cell ?? cell;
    const { x, y } = centre(at);
    const nearGrove = (map: SampleMap): number =>
      map.regions
        .flatMap(decorate(map).near)
        .filter((each) => each.name !== 'grass')
        .filter((each) => Math.hypot(each.x - x + 82, each.y - 6 - y + 47) < 31).length;
    const first: MapHome = {
      ...{ id: 0, name: 'Ashvale', civ: 0, tier: 'camp', people: 10, regions: 1 },
      ...{ cell: at, first: true, buildings: [] },
    };
    expect(nearGrove({ ...world, homes: [first] })).toBe(0);
    expect(nearGrove(world)).toBeGreaterThan(0);
  });
});
