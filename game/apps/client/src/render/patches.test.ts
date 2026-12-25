import type { Point } from '@alive/hex';
import { describe, expect, it } from 'vitest';
import { corners, RADIUS } from './map-units.ts';
import { area, HEX_AREA, patchShape, placePatches } from './patches.ts';
import type { SampleRegion, Terrain } from './sample-map.ts';

const cell = { col: 5, row: 6 };
const NOBODY = Array.from({ length: 6 }, (): Terrain | undefined => undefined);
const region = (...patches: [Terrain, number][]): SampleRegion => ({
  cell,
  terrain: 'plains',
  owner: undefined,
  fog: 'clear',
  patches: patches.map(([terrain, share]) => ({ terrain, share })),
});
const isInside = (hex: Point[], { x, y }: Point): boolean =>
  hex.every((a, i) => {
    const b = hex[(i + 1) % 6] as Point;
    return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) >= -0.001;
  });
const shares = [0.05, 0.1, 0.15, 0.2, 0.25];

describe('patches of other ground', () => {
  it('cover their share of the region, wherever they lie', () => {
    for (const share of shares) {
      for (let i = 0; i < 6; i++) {
        for (const edge of [undefined, i]) {
          const part = Math.abs(area(patchShape(cell, share, edge, i / 6))) / HEX_AREA;
          // One from next door reaches a hair past the edge, to leave no gap.
          expect(Math.abs(part - share)).toBeLessThan(0.02);
        }
      }
    }
  });

  it('stay in their region', () => {
    const hex = corners(cell, RADIUS + 1.6);
    for (const share of shares) {
      for (let i = 0; i < 6; i++) {
        for (const edge of [undefined, i]) {
          for (const point of patchShape(cell, share, edge, i / 6)) {
            expect(isInside(hex, point)).toBe(true);
          }
        }
      }
    }
  });

  it('grow in from the edge where the same ground lies', () => {
    const around = NOBODY.map((_, edge) => (edge === 2 ? ('forest' as const) : undefined));
    const [forest, hills] = placePatches(region(['forest', 0.2], ['hills', 0.1]), around);
    expect(forest).toMatchObject({ terrain: 'forest', edge: 2 });
    expect(hills).toMatchObject({ terrain: 'hills', edge: undefined });
  });

  it('keep apart when they can choose', () => {
    const around: Terrain[] = ['forest', 'forest', 'plains', 'hills', 'plains', 'hills'];
    const placed = placePatches(region(['forest', 0.2], ['hills', 0.1]), around);
    const [a, b] = placed.map(({ edge }) => edge ?? 0) as [number, number];
    expect(Math.min((a - b + 6) % 6, (b - a + 6) % 6)).toBeGreaterThan(1);
  });

  it('are the same each time, and there are none without a mix', () => {
    const mixed = region(['forest', 0.2], ['hills', 0.1]);
    expect(placePatches(mixed, NOBODY)).toEqual(placePatches(mixed, NOBODY));
    expect(placePatches(region(), NOBODY)).toEqual([]);
  });
});
