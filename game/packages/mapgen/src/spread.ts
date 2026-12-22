import type { RngStream } from '@alive/data/rng';
import { pick } from '@alive/data/rng';
import type { Grid } from './grid.ts';

/** Straight steps between two regions, over land or water. The same as `distance` in `@alive/hex`. */
export function stepsBetween({ size: { cols } }: Grid, a: number, b: number): number {
  const rowA = Math.trunc(a / cols);
  const rowB = Math.trunc(b / cols);
  const down = Math.abs(rowA - rowB);
  // Twice the way across, because odd rows sit half a region to the right.
  const across = Math.abs(2 * ((a % cols) - (b % cols)) + (rowA & 1) - (rowB & 1));
  return down + Math.max(0, (across - down) / 2);
}

/** Whether a region is at least `apart` steps from all the others. */
export function farFrom(
  grid: Grid,
  region: number,
  others: readonly number[],
  apart: number,
): boolean {
  return others.every((other) => stepsBetween(grid, region, other) >= apart);
}

/**
 * For each region of `land`, which place is nearest. The first one wins a tie. It is asked for every
 * region of large maps, many times, so it works `stepsBetween` out by itself.
 */
export function nearestPlace(
  { size: { cols } }: Grid,
  land: readonly number[],
  places: readonly number[],
): Int32Array {
  const rows = Int32Array.from(places, (id) => Math.trunc(id / cols));
  const halves = Int32Array.from(places, (id, i) => 2 * (id % cols) + ((rows[i] as number) & 1));
  const best = new Int32Array(land.length);
  for (let at = 0; at < land.length; at++) {
    const id = land[at] as number;
    const row = Math.trunc(id / cols);
    const half = 2 * (id - row * cols) + (row & 1);
    let least = Infinity;
    for (let i = 0; i < places.length; i++) {
      const down = Math.abs(row - (rows[i] as number));
      const across = Math.abs(half - (halves[i] as number));
      const steps = across > down ? (across + down) / 2 : down;
      if (steps >= least) continue;
      least = steps;
      best[at] = i;
    }
  }
  return best;
}

/** Rounds of moving every place to the middle of its land. It settles in fewer. */
const ROUNDS = 12;

/**
 * Picks `count` of the `allowed` regions, spread evenly over `land`: first far from each other, then
 * each moves to the middle of the land that is nearest to it.
 */
export function spreadOver(
  grid: Grid,
  land: readonly number[],
  allowed: readonly number[],
  count: number,
  luck: RngStream,
): number[] | undefined {
  if (allowed.length < count) return undefined;
  const places = [pick(luck, allowed)];
  const gaps = allowed.map(() => Infinity);
  while (places.length < count) {
    const last = places.at(-1) as number;
    allowed.forEach((id, at) => {
      gaps[at] = Math.min(gaps[at] as number, stepsBetween(grid, id, last));
    });
    const widest = gaps.reduce((most, gap) => Math.max(most, gap), 0);
    places.push(allowed[gaps.indexOf(widest)] as number);
  }
  for (let round = 0; round < ROUNDS; round++) {
    const owner = nearestPlace(grid, land, places);
    const ownerOfAllowed = nearestPlace(grid, allowed, places);
    const middles = middlesOf(grid, land, owner, count);
    const moved = places.map((place, i) => {
      const choices = allowed.filter((_, at) => ownerOfAllowed[at] === i);
      const middle = middles[i];
      if (middle === undefined || choices.length === 0) return place;
      return bestOf(choices, (id) => stepsBetween(grid, id, middle));
    });
    if (moved.every((place, i) => place === places[i])) break;
    places.splice(0, count, ...moved);
  }
  return places;
}

/** The region in the middle of each owner's land, or nothing for an owner without land. */
function middlesOf(
  { size: { cols } }: Grid,
  land: readonly number[],
  owner: Int32Array,
  count: number,
): (number | undefined)[] {
  const sums = Array.from({ length: count }, () => ({ regions: 0, col: 0, row: 0 }));
  land.forEach((id, at) => {
    const sum = sums[owner[at] as number];
    if (!sum) return;
    sum.regions++;
    sum.col += id % cols;
    sum.row += Math.trunc(id / cols);
  });
  return sums.map(({ regions, col, row }) =>
    regions === 0 ? undefined : Math.trunc(row / regions) * cols + Math.trunc(col / regions),
  );
}

/** The region with the lowest score. The first one wins a tie. */
function bestOf(ids: readonly number[], score: (id: number) => number): number {
  let best = ids[0] as number;
  let least = Infinity;
  for (const id of ids) {
    const value = score(id);
    if (value < least) [best, least] = [id, value];
  }
  return best;
}
