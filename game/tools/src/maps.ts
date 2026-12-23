import { fnv1a64 } from '@alive/data/hash';
import { createStream } from '@alive/data/rng';
import { cellToId, distance, move, neighboursInside, spiral } from '@alive/hex';
import type { GameMap, Land, MapSettings } from '@alive/mapgen';
import {
  checkMap,
  generateMap,
  isWater,
  LAND_REGIONS,
  LAND_SHAPES,
  mainTerrain,
  MAP_SIZES,
  OCEAN_WIDTH,
  OVERSEAS_PERCENT,
  SEA_BETWEEN,
  TERRAINS,
} from '@alive/mapgen';
import { homeProblems, RESOURCES, resourceProblems } from './homes.ts';

/** Every size with every kind of land: twelve kinds of map. */
export const MAP_KINDS: readonly MapSettings[] = MAP_SIZES.flatMap((size) =>
  LAND_SHAPES.map((shape) => ({ size, shape })),
);

/** The map a new game gets from this seed. */
export function mapOf(settings: MapSettings, seed: number): GameMap {
  return generateMap(settings, createStream(seed, 'map'), RESOURCES);
}

/** A short code of a whole map. Equal maps have equal codes. */
export function mapPrint(map: GameMap): string {
  return fnv1a64(JSON.stringify(map));
}

export interface MapFacts {
  /** Land regions in each separate land, the largest first. */
  lands: number[];
  /** Regions in each lake, the largest first. */
  lakes: number[];
  /** Sources of rivers. */
  rivers: number;
  /** Rivers that never reach the sea or a lake. */
  lost: number;
  /** The least number of sea regions between the land overseas and any other. */
  ocean: number;
}

/** Measures a finished map from the outside, without asking the generator how it was made. */
export function mapFacts(map: GameMap): MapFacts {
  const lake = (land: Land): boolean => mainTerrain(land) === 'lake';
  const bySize = (groups: number[][]): number[] =>
    groups.map((ids) => ids.length).sort((a, b) => b - a);
  const far = new Set(map.overseas);
  const others = map.regions.filter((land) => land.coast && !far.has(land.id));
  const shore = map.regions.filter((land) => land.coast && far.has(land.id));
  const gap = shore.reduce(
    (least, a) => others.reduce((low, b) => Math.min(low, distance(a, b)), least),
    Infinity,
  );
  return {
    lands: bySize(groups(map, (land) => !isWater(land))),
    lakes: bySize(groups(map, lake)),
    ...riverFacts(map),
    ocean: gap - 1,
  };
}

/** Everything about a map that is not as the plan asks. A good map gives an empty list. */
export function mapProblems(map: GameMap, settings: MapSettings): string[] {
  const { size, shape } = settings;
  checkMap(map);
  const { rivers, lost, ocean, lands } = mapFacts(map);
  const land = lands.reduce((sum, regions) => sum + regions, 0);
  const problems: string[] = [];
  const expect = (good: boolean, problem: string): void => void (good || problems.push(problem));

  expect(land === LAND_REGIONS[size], `${land} land regions`);
  const share = Math.round((LAND_REGIONS[size] * OVERSEAS_PERCENT) / 100);
  expect(map.overseas.length === share, `${map.overseas.length} regions overseas`);
  expect(ocean >= OCEAN_WIDTH, `the ocean is ${ocean} wide`);
  expect(rivers * 100 >= land * 2, `${rivers} rivers`);
  expect(lost === 0, `${lost} rivers never reach water`);
  expect(
    map.overseas.every((id) => ['warm', 'tropical'].includes(map.regions[id]?.temperature ?? '')),
    'cold land overseas',
  );
  if (shape === 'continent') expect(lands.length === 2, `${lands.length} lands`);
  if (shape === 'continents') expect(lands.length >= 3, `${lands.length} lands`);
  if (shape === 'islands') expect(lands.length >= 10, `${lands.length} lands`);
  expect(closestLands(map) >= SEA_BETWEEN[shape], `lands only ${closestLands(map)} apart`);
  // Tundra needs land in the far north, which a small world of several continents can lack.
  const kinds = new Set(map.regions.map(mainTerrain));
  const missing = TERRAINS.filter((terrain) => terrain !== 'tundra' && !kinds.has(terrain));
  expect(missing.length === 0, `no ${missing.join(', ')}`);
  const { cols, rows } = map.size;
  const edge = ({ col, row }: Land): number => Math.min(col, row, cols - 1 - col, rows - 1 - row);
  expect(!map.regions.some((r) => !isWater(r) && edge(r) < 2), 'land at the end of the map');
  return [...problems, ...resourceProblems(map), ...homeProblems(map, settings)];
}

/** All groups of touching regions that `belongs` accepts. */
function groups(map: GameMap, belongs: (land: Land) => boolean): number[][] {
  const seen = new Set<number>();
  const found: number[][] = [];
  for (const start of map.regions) {
    if (seen.has(start.id) || !belongs(start)) continue;
    seen.add(start.id);
    const group = [start.id];
    for (const id of group) {
      for (const cell of neighboursInside(map.size, map.regions[id] as Land)) {
        const other = cellToId(map.size, cell);
        if (seen.has(other) || !belongs(map.regions[other] as Land)) continue;
        seen.add(other);
        group.push(other);
      }
    }
    found.push(group);
  }
  return found;
}

/** The least number of regions between any two lands, looking no further than 3. */
function closestLands(map: GameMap): number {
  const landOf = new Map<number, number>();
  groups(map, (land) => !isWater(land)).forEach((ids, i) => ids.forEach((id) => landOf.set(id, i)));
  let least = 3;
  for (const region of map.regions) {
    if (!region.coast) continue;
    for (const cell of spiral(region, 3)) {
      if (cell.col < 0 || cell.row < 0 || cell.col >= map.size.cols || cell.row >= map.size.rows) {
        continue;
      }
      const other = landOf.get(cellToId(map.size, cell));
      if (other === undefined || other === landOf.get(region.id)) continue;
      least = Math.min(least, distance(region, cell) - 1);
    }
  }
  return least;
}

/** Follows the rivers from corner to corner. A corner is the three regions that meet there. */
function riverFacts({ size, regions }: GameMap): { rivers: number; lost: number } {
  const next = new Map<string, string[]>();
  const wet = new Set<string>();
  for (const land of regions) {
    // Edges 0 to 2, so that each river edge is counted from one bank only.
    for (const edge of land.rivers.filter((side) => side < 3)) {
      const across = (turn: number): number => cellToId(size, move(land, (edge + turn) % 6));
      const ends = [1, 5].map((turn) => {
        const corner = [land.id, across(0), across(turn)].sort((a, b) => a - b);
        const key = corner.join();
        if (corner.some((id) => isWater(regions[id] as Land))) wet.add(key);
        return key;
      }) as [string, string];
      next.set(ends[0], [...(next.get(ends[0]) ?? []), ends[1]]);
      next.set(ends[1], [...(next.get(ends[1]) ?? []), ends[0]]);
    }
  }
  const reached = new Set(wet);
  const queue = [...wet];
  for (const corner of queue) {
    for (const other of next.get(corner) ?? []) {
      if (reached.has(other)) continue;
      reached.add(other);
      queue.push(other);
    }
  }
  const sources = [...next].filter(([corner, ways]) => ways.length === 1 && !wet.has(corner));
  return {
    rivers: sources.length,
    lost: sources.filter(([corner]) => !reached.has(corner)).length,
  };
}
