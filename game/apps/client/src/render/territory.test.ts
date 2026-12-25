import { describe, expect, it } from 'vitest';
import type { SampleRegion } from './sample-map.ts';
import { pointOnSmallMap } from './small-map.ts';
import { heldSame, tintAt } from './territory.ts';
import { wholeLand } from './whole-land.ts';

describe('the colour over a people’s land', () => {
  it('is light from near and stronger from far away, without a jump, as in mockup 0.2', () => {
    expect([1.8, 0.9, 0.55, 0.2].map((zoom) => Number(tintAt(zoom).toFixed(3)))).toEqual([
      0.1, 0.1, 0.38, 0.5,
    ]);
    for (let zoom = 0.3; zoom < 1.2; zoom += 0.01) {
      const step = tintAt(zoom) - tintAt(zoom + 0.01);
      expect(step).toBeGreaterThanOrEqual(-1e-9);
      expect(step).toBeLessThan(0.02);
    }
  });
});

describe('who holds a region', () => {
  const region: SampleRegion = { cell: { col: 0, row: 0 }, owner: 1, fog: 'clear' };
  it('is drawn again for another owner or when it comes in or out of sight', () => {
    expect(heldSame(region, { ...region, wood: 0.5 })).toBe(true);
    expect(heldSame(region, { ...region, owner: 2 })).toBe(false);
    expect(heldSame(region, { ...region, fog: 'dimmed' })).toBe(false);
    expect(heldSame(region, undefined)).toBe(false);
  });
});

describe('land with made-up peoples', () => {
  const plain = wholeLand(7, { size: 'small', civilisations: 3 });
  const map = wholeLand(7, { size: 'small' }, { peoples: true, fog: true });
  it('is the same land, with every people of its size on it and none on water', () => {
    expect(new Set(map.regions.map(({ owner }) => owner))).toEqual(new Set([undefined, 0, 1, 2]));
    map.regions.forEach((region, id) => {
      expect(region.terrain).toBe(plain.regions[id]?.terrain);
      if (region.terrain === 'water') expect(region.owner).toBeUndefined();
      if (region.owner === 0) expect(region.fog).toBe('clear');
    });
    expect(new Set(map.regions.map(({ fog }) => fog)).size).toBe(3);
  });
});

describe('a click on the small map', () => {
  it('finds the region under it', () => {
    const map = wholeLand(7, { size: 'small' });
    // The first region reaches from the edge to its middle, half a region in.
    expect(pointOnSmallMap(map, 0, 0)).toEqual({ x: -48.5, y: -56 });
    const { x, y } = pointOnSmallMap(map, 1, 1);
    expect(x).toBeCloseTo(97 * map.size.cols);
    expect(y).toBeCloseTo(84 * (map.size.rows - 1) + 56);
  });
});
