import { expect, it } from 'vitest';
import { measureRivers } from './near-rivers.ts';

it('measures how far the nearest river is', () => {
  const toRiver = measureRivers([
    {
      width: 6,
      points: [
        { x: -200, y: 0 },
        { x: 0, y: 0 },
        { x: 200, y: 0 },
      ],
    },
  ]);
  expect(toRiver({ x: 10, y: 0 })).toBeCloseTo(0);
  expect(toRiver({ x: -150, y: 12 })).toBeCloseTo(12);
  expect(toRiver({ x: 210, y: 0 })).toBeCloseTo(10);
  // Beyond its reach it no longer matters how far.
  expect(toRiver({ x: 0, y: 500 })).toBe(40);
});

it('follows the curve, not the corner it bends towards', () => {
  const toRiver = measureRivers([
    {
      width: 6,
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
      ],
    },
  ]);
  // The drawn line passes an eighth of the way inside the corner.
  expect(toRiver({ x: 100, y: 0 })).toBeGreaterThan(10);
  expect(toRiver({ x: 87.5, y: 12.5 })).toBeLessThan(1);
});

it('says a map without rivers has none near', () => {
  expect(measureRivers([])({ x: 0, y: 0 })).toBe(40);
});
