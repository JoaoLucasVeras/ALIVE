import type { RngStream } from '@alive/data/rng';
import { shuffle } from '@alive/data/rng';
import type { Grid } from './grid.ts';
import { across, NONE, stepsFrom } from './grid.ts';
import type { Land } from './land.ts';
import { isWater, mainTerrain } from './land.ts';
import type { Lying } from './resources.ts';
import { has } from './resources.ts';
import {
  START_LAND_PERCENT,
  START_NEAR,
  START_NEEDS,
  START_ROOM,
  STARTS_APART,
  TIN_STEPS,
} from './settings.ts';
import { farFrom, nearestPlace, spreadOver } from './spread.ts';

/** Ways to spread the starts that are tried on one map. */
const SPREADS = 4;

/**
 * Where each people begins: places that all have the first materials close by, room to grow and the
 * same way to tin, spread evenly over the land. Gives nothing if this map has no such places.
 */
export function chooseStarts(
  grid: Grid,
  regions: readonly Land[],
  lying: Lying,
  home: readonly number[],
  count: number,
  luck: RngStream,
): number[] | undefined {
  const onLand = (id: number): boolean => !isWater(regions[id] as Land);
  const walk = (ids: readonly string[], limit: number): Int32Array =>
    stepsFrom(grid, has(lying, ids), limit, onLand);

  const needs = START_NEEDS.map((ids) => walk(ids, START_NEAR + 1));
  const good = home.filter(
    (id) => canBegin(regions[id] as Land) && needs.every((steps) => (steps[id] ?? 0) <= START_NEAR),
  );
  const tin = walk(['tin_ore'], Math.max(...TIN_STEPS) + 2);
  const fair = TIN_STEPS.map((steps) =>
    good.filter((id) => (tin[id] === steps || tin[id] === steps + 1) && hasRoom(grid, id, onLand)),
  );
  // Another way to spread them over this map is much quicker to try than another map.
  let best: number[] | undefined;
  let most: number = START_LAND_PERCENT.least;
  for (let i = 0; i < SPREADS; i++) {
    for (const allowed of fair) {
      const places = spreadOver(grid, home, allowed, count, luck);
      if (!places) continue;
      // Shuffled, so that the first people does not always begin in the same part of the world.
      const starts = shuffle(luck, places);
      const percent = smallestShare(grid, home, starts);
      if (percent < most) continue;
      if (percent >= START_LAND_PERCENT.enough) return starts;
      [best, most] = [starts, percent + 1];
    }
  }
  return best;
}

/** The best places when no map was fair: spread evenly, and nothing more. */
export function anyStarts(
  grid: Grid,
  regions: readonly Land[],
  home: readonly number[],
  count: number,
  luck: RngStream,
): number[] {
  const dry = home.filter((id) => canBegin(regions[id] as Land));
  const starts =
    spreadOver(grid, home, dry, count, luck) ?? spreadOver(grid, home, home, count, luck);
  if (!starts) throw new Error(`There is no room for ${count} peoples`);
  return shuffle(luck, starts);
}

/** Green land that is not cold: cold land can only be settled once hide clothing is known. */
function canBegin(land: Land): boolean {
  return land.temperature !== 'cold' && ['plains', 'forest', 'hills'].includes(mainTerrain(land));
}

function hasRoom(grid: Grid, start: number, onLand: (id: number) => boolean): boolean {
  const seen = new Set([start]);
  let edge = [start];
  for (let step = 0; step < START_ROOM.steps; step++) {
    const next: number[] = [];
    for (const id of edge) {
      for (let side = 0; side < 6; side++) {
        const other = across(grid, id, side);
        if (other === NONE || seen.has(other) || !onLand(other)) continue;
        seen.add(other);
        next.push(other);
      }
    }
    if (seen.size >= START_ROOM.regions) return true;
    edge = next;
  }
  return false;
}

/**
 * The land nearest to a start, in percent of an equal share, for the start that has the least. 0 when
 * two starts are too close to each other.
 */
function smallestShare(grid: Grid, home: readonly number[], starts: readonly number[]): number {
  const close = starts.some((start, i) => !farFrom(grid, start, starts.slice(0, i), STARTS_APART));
  if (close) return 0;
  const shares = starts.map(() => 0);
  for (const owner of nearestPlace(grid, home, starts)) shares[owner] = (shares[owner] ?? 0) + 1;
  return Math.trunc((Math.min(...shares) * starts.length * 100) / home.length);
}
