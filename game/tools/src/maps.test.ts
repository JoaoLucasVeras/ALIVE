import type { GameMap, Land } from '@alive/mapgen';
import { isWater } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { startFacts } from './homes.ts';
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

  it('a resource in the wrong place, or in none', () => {
    const wood = (map: GameMap) => map.regions.filter((land) => land.resources.includes('wood'));
    expect(broken((map) => (map.regions[0] as Land).resources.push('horses'))).toContain(
      'horses is in region 0, a wrong place',
    );
    expect(broken((map) => wood(map).forEach((land) => (land.resources = [])))).toContain(
      'no wood',
    );
  });

  it('starts that are not fair', () => {
    const strip = (map: GameMap, id: string) =>
      map.regions.forEach((land) => (land.resources = land.resources.filter((r) => r !== id)));
    expect(broken((map) => strip(map, 'clay'))).toMatch(/start \d+ has no clay within 2 steps/);
    expect(broken((map) => strip(map, 'tin_ore'))).toMatch(/start \d+ cannot walk to tin/);
    expect(broken((map) => map.starts.pop())).toContain('2 starts, not 3');
    // Tin beside one start only.
    const near = broken((map) => {
      const land = map.regions[map.starts[0] ?? 0] as Land;
      land.resources = [...land.resources, 'tin_ore'].sort();
    });
    expect(near).toMatch(/tin is 0, \d+, \d+ steps away/);
  });

  it('as many independent peoples as asked for', () => {
    for (const landPerIndependent of [25, 100]) {
      const settings = { ...kind, landPerIndependent };
      const map = mapOf(settings, 1);
      expect(map.independents).toHaveLength(800 / landPerIndependent);
      expect(mapProblems(map, settings)).toEqual([]);
    }
    expect(() => mapOf({ ...kind, landPerIndependent: 0 }, 1)).toThrow('for every 0 regions');
  });

  it('too few independent peoples, or one at a start', () => {
    expect(broken((map) => map.independents.pop())).toBe('15 independent peoples');
    const beside = broken((map) => {
      const start = map.starts[0] ?? 0;
      map.independents = map.independents.map((id, i) => (i === 0 ? start + 1 : id));
      map.independents.sort((a, b) => a - b);
    });
    expect(beside).toContain('an independent people at a start');
  });

  it('measures the starts', () => {
    const facts = startFacts(mapOf(kind, 1));
    expect(facts).toHaveLength(3);
    expect(facts.reduce((sum, { land }) => sum + land, 0)).toBe(760);
  });

  it('measures lands and lakes', () => {
    const { lands, lakes, ocean } = mapFacts(mapOf(kind, 1));
    expect(lands).toEqual([760, 40]);
    expect(lakes.length).toBeGreaterThan(0);
    expect(ocean).toBeGreaterThanOrEqual(6);
  });
});
