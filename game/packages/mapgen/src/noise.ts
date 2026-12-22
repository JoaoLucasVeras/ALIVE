import type { RngStream } from '@alive/data/rng';
import { int } from '@alive/data/rng';
import type { Grid } from './grid.ts';

/** Half a region's width and the height of a row, so hills are round and not stretched. */
const HALF_COLUMN = 500;
const ROW = 866;
const ONE = 1000;
const LAYERS: readonly (readonly [part: number, percent: number])[] = [
  [1, 54],
  [2, 28],
  [4, 18],
];

/**
 * Smooth random numbers from 0 to 1000, one for each region: a grid of random points about `wide`
 * regions apart with smooth steps between them, then two finer grids on top.
 */
export function noise({ size, count }: Grid, luck: RngStream, wide: number): Int32Array {
  const result = new Int32Array(count);
  for (const [part, percent] of LAYERS) {
    const gap = Math.max(1000, Math.trunc((wide * ONE) / part));
    const across = Math.trunc((size.cols * ONE) / gap) + 3;
    const down = Math.trunc((size.rows * ROW) / gap) + 2;
    const points = Int32Array.from({ length: across * down }, () => int(luck, ONE + 1));
    // Where each column lies between its two points. Odd rows sit half a region to the right.
    const places = Int32Array.from({ length: size.cols * 2 }, (_, half) => half * HALF_COLUMN);
    const lefts = places.map((x) => Math.trunc(x / gap));
    const rights = places.map((x) => smooth(Math.trunc(((x % gap) * ONE) / gap)));
    for (let row = 0; row < size.rows; row++) {
      const y = row * ROW;
      const line = Math.trunc(y / gap) * across;
      const below = smooth(Math.trunc(((y % gap) * ONE) / gap));
      for (let col = 0; col < size.cols; col++) {
        const half = 2 * col + (row & 1);
        const corner = line + (lefts[half] as number);
        const right = rights[half] as number;
        const top = between(points[corner] as number, points[corner + 1] as number, right);
        const low = between(
          points[corner + across] as number,
          points[corner + across + 1] as number,
          right,
        );
        const id = row * size.cols + col;
        result[id] = (result[id] as number) + (((between(top, low, below) * percent) / 100) | 0);
      }
    }
  }
  return result;
}

/** `| 0` cuts off the fraction, as `Math.trunc` does, and is faster. The numbers stay below 2^31. */
function between(a: number, b: number, part: number): number {
  return ((a * (ONE - part) + b * part) / ONE) | 0;
}

/** Starts and ends slowly, so the grid of points does not show. */
function smooth(part: number): number {
  return Math.trunc((part * part * (3 * ONE - 2 * part)) / (ONE * ONE));
}
