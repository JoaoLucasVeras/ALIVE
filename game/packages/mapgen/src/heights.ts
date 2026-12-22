import type { RngStream } from '@alive/data/rng';
import type { Grid } from './grid.ts';
import { NONE, stepsFrom } from './grid.ts';
import { noise } from './noise.ts';
import type { Shape } from './shape-land.ts';

export interface Heights {
  /** How high each region is, above 0. Water is 0. */
  height: Int32Array;
  /** Its place among the regions of the same land: 0 is the highest, 999 the lowest. */
  rank: Int32Array;
}

/** The highest of each land, in thousandths, are mountains, and the next are hills. */
export const MOUNTAINS = 80;
export const HILLS = 220;

/** Mountains stand in long ranges, and the land falls toward the sea. */
export function makeHeights(grid: Grid, { lands }: Shape, luck: RngStream): Heights {
  const range = noise(grid, luck, 11);
  const rough = noise(grid, luck, 6);
  const inland = stepsFrom(grid, (id) => lands[id] === NONE, 6);
  const height = new Int32Array(grid.count);
  const regions: number[][] = [];
  for (let id = 0; id < grid.count; id++) {
    const land = lands[id] ?? NONE;
    if (land === NONE) continue;
    // Highest where the noise crosses its middle, and that line is long and thin.
    const ridge = Math.max(0, 1000 - 5 * Math.abs((range[id] ?? 0) - 500));
    height[id] =
      1 +
      Math.trunc(ridge / 2) +
      Math.trunc(((rough[id] ?? 0) * 2) / 5) +
      Math.min(inland[id] ?? 0, 5) * 60;
    (regions[land] ??= []).push(id);
  }
  const rank = new Int32Array(grid.count);
  for (const ids of regions) {
    ids.sort((a, b) => (height[b] ?? 0) - (height[a] ?? 0) || a - b);
    ids.forEach((id, place) => (rank[id] = Math.trunc((place * 1000) / ids.length)));
  }
  return { height, rank };
}
