import type { RngStream } from '@alive/data/rng';
import { shuffle } from '@alive/data/rng';
import type { Grid } from './grid.ts';
import { across } from './grid.ts';
import type { Land, Site } from './land.ts';
import { isWater, mainTerrain, SITES } from './land.ts';
import { LAND_PER_SITE, SITE_FROM_START, SITES_APART } from './settings.ts';
import { farFrom } from './spread.ts';

/** Marks the special sites. A kind that finds too few places gets fewer. */
export function placeSites(
  grid: Grid,
  regions: readonly Land[],
  home: readonly number[],
  land: number,
  starts: readonly number[],
  luck: RngStream,
): void {
  const placed: number[] = [];
  for (const site of SITES) {
    let left = Math.round(land / LAND_PER_SITE);
    for (const id of shuffle(
      luck,
      home.filter((region) => suits(grid, regions, region, site)),
    )) {
      if (left === 0) break;
      if (!farFrom(grid, id, starts, SITE_FROM_START)) continue;
      if (!farFrom(grid, id, placed, SITES_APART)) continue;
      (regions[id] as Land).site = site;
      placed.push(id);
      left--;
    }
  }
}

function suits(grid: Grid, regions: readonly Land[], id: number, site: Site): boolean {
  const land = regions[id] as Land;
  const main = mainTerrain(land);
  const beside = (edge: number): Land | undefined => regions[across(grid, id, (edge + 6) % 6)];
  const is = (edge: number, kind: string): boolean => {
    const other = beside(edge);
    return other !== undefined && mainTerrain(other) === kind;
  };
  switch (site) {
    // Green lowland where a river reaches the sea.
    case 'fertileDelta':
      return (
        ['plains', 'forest', 'wetland'].includes(main) &&
        land.temperature !== 'cold' &&
        land.rainfall !== 'dry' &&
        land.rivers.some((edge) => is(edge - 1, 'sea') || is(edge + 1, 'sea'))
      );
    // A gap in the mountains: they stand on two opposite sides, with a way in and a way out.
    case 'mountainPass': {
      const open = (edge: number): boolean => {
        const other = beside(edge);
        return other !== undefined && !isWater(other) && mainTerrain(other) !== 'mountain';
      };
      return (
        main !== 'mountain' &&
        [0, 1, 2].some(
          (edge) =>
            is(edge, 'mountain') &&
            is(edge + 3, 'mountain') &&
            (open(edge + 1) || open(edge + 2)) &&
            (open(edge + 4) || open(edge + 5)),
        )
      );
    }
    // Deep in a forest, away from any water.
    case 'sacredGrove':
      return (
        main === 'forest' &&
        land.rivers.length === 0 &&
        [0, 1, 2, 3, 4, 5].every((edge) => is(edge, 'forest'))
      );
  }
}
