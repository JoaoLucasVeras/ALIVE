import type { GameMap, Land } from '@alive/mapgen';
import { isWater } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { MAP_KINDS, mapFacts, mapOf, mapPrint, mapProblems } from './maps.ts';

// `npm run maps` does the same for 100 seeds of every kind.
describe('generated maps', () => {
  it.each(MAP_KINDS.map((kind) => [`${kind.size} ${kind.shape}`, kind] as const))(
    '%s: good, and the same each time',
    (_name, kind) => {
      const seeds = kind.size === 'huge' ? [1] : [1, 2, 3];
      const prints = seeds.map((seed) => {
        const map = mapOf(kind, seed);
        expect(mapProblems(map, kind)).toEqual([]);
        expect(mapPrint(mapOf(kind, seed))).toBe(mapPrint(map));
        return mapPrint(map);
      });
      expect(new Set(prints).size).toBe(seeds.length);
    },
  );
});

describe('the checks find a map that is wrong', () => {
  const kind = { size: 'small', shape: 'continent' } as const;
  const broken = (change: (map: GameMap) => void): string => {
    const map = mapOf(kind, 1);
    change(map);
    return mapProblems(map, kind).join('\n');
  };

  it('too few rivers', () => {
    expect(broken((map) => map.regions.forEach((land) => (land.rivers = [])))).toContain(
      '0 rivers',
    );
  });

  it('a river that goes nowhere', () => {
    const lost = broken((map) => {
      const inland = (land: Land | undefined): boolean =>
        !!land && !isWater(land) && !land.coast && land.rivers.length === 0;
      const west = map.regions.find(
        ({ id }) => id > 0 && [0, 1, 2].every((step) => inland(map.regions[id + step])),
      ) as Land;
      (map.regions[west.id + 1] as Land).rivers = [0];
      (map.regions[west.id + 2] as Land).rivers = [3];
    });
    expect(lost).toMatch(/[1-9] rivers never reach water/);
  });

  it('too little land overseas, or a cold one', () => {
    expect(
      broken((map) => ((map.regions[map.overseas[0] ?? 0] as Land).temperature = 'cold')),
    ).toBe('cold land overseas');
  });

  it('the wrong kind of land', () => {
    expect(mapProblems(mapOf(kind, 1), { ...kind, shape: 'islands' })).toContain('2 lands');
  });

  it('measures lands and lakes', () => {
    const { lands, lakes, ocean } = mapFacts(mapOf(kind, 1));
    expect(lands).toEqual([760, 40]);
    expect(lakes.length).toBeGreaterThan(0);
    expect(ocean).toBeGreaterThanOrEqual(6);
  });
});
