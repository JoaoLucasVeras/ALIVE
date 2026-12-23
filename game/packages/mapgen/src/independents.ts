import type { RngStream } from '@alive/data/rng';
import { shuffle } from '@alive/data/rng';
import type { Grid } from './grid.ts';
import { stepsFrom } from './grid.ts';
import type { Land } from './land.ts';
import { mainTerrain } from './land.ts';
import type { Lying } from './resources.ts';
import { has } from './resources.ts';
import { INDEPENDENT_FROM_START, INDEPENDENTS_APART } from './settings.ts';
import { farFrom } from './spread.ts';

const FOOD = ['berries', 'fish', 'game', 'wild_grain'];
/** Tried first, so that they do not crowd together while there is room. */
const WIDE = 7;

/** Homes of the small independent peoples, in order: spread out, with food, and off the starts. */
export function placeIndependents(
  grid: Grid,
  regions: readonly Land[],
  lying: Lying,
  home: readonly number[],
  wanted: number,
  starts: readonly number[],
  luck: RngStream,
): number[] {
  const food = stepsFrom(grid, has(lying, FOOD), 2);
  const places = shuffle(
    luck,
    home.filter((id) => {
      const region = regions[id] as Land;
      return (
        mainTerrain(region) !== 'mountain' &&
        region.site === null &&
        (food[id] ?? 0) < 2 &&
        farFrom(grid, id, starts, INDEPENDENT_FROM_START)
      );
    }),
  );
  let homes: number[] = [];
  for (let apart = WIDE; apart >= INDEPENDENTS_APART && homes.length < wanted; apart--) {
    homes = [];
    for (const id of places) {
      if (homes.length === wanted) break;
      if (farFrom(grid, id, homes, apart)) homes.push(id);
    }
  }
  return homes.sort((a, b) => a - b);
}
