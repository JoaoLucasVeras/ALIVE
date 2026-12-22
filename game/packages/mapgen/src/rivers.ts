import type { RngStream } from '@alive/data/rng';
import { int } from '@alive/data/rng';
import { oppositeEdge } from '@alive/hex';
import type { Grid } from './grid.ts';
import { across, NONE } from './grid.ts';
import { Heap } from './heap.ts';
import type { Heights } from './heights.ts';
import { HILLS } from './heights.ts';
import { RIVERS_PER_1000 } from './settings.ts';
import type { Shape } from './shape-land.ts';

export interface River {
  /** The edges it runs along from its source, each as a region and one of its edges. */
  course: (readonly [region: number, edge: number])[];
  /** It ends in another river, and not in the sea or a lake. */
  joins: boolean;
}

/**
 * Rivers run along edges, so they go from corner to corner. Three regions meet at a corner. Every
 * corner is the top of one region (twice its id) or the bottom of one (twice its id, plus 1).
 */
const TOP = 0;
const SOUTH_EAST = 1;
const SOUTH_WEST = 2;
const WEST = 3;
const NORTH_WEST = 4;
const NORTH_EAST = 5;

interface Way {
  corner: number;
  region: number;
  edge: number;
}

/** The three regions that meet at a corner. */
function around(grid: Grid, corner: number): [number, number, number] {
  const id = corner >> 1;
  return corner % 2 === TOP
    ? [id, across(grid, id, NORTH_WEST), across(grid, id, NORTH_EAST)]
    : [id, across(grid, id, SOUTH_WEST), across(grid, id, SOUTH_EAST)];
}

/** The corners at the other end of a corner's three edges. */
function ways(grid: Grid, corner: number): Way[] {
  const [id, left, right] = around(grid, corner);
  const top = corner % 2 === TOP;
  const beyond = across(grid, right, top ? NORTH_WEST : SOUTH_WEST);
  const turned = (region: number): number => (region === NONE ? NONE : region * 2 + (top ? 1 : 0));
  return [
    { corner: turned(left), region: id, edge: top ? NORTH_WEST : SOUTH_WEST },
    { corner: turned(right), region: id, edge: top ? NORTH_EAST : SOUTH_EAST },
    { corner: turned(beyond), region: right, edge: WEST },
  ];
}

/** Which corner the water of every corner runs to. */
interface Flow {
  /** The way down from each corner, or nothing where the water ends. */
  down: (Way | undefined)[];
  /** How many edges it is to the sea or a lake. `NONE` for a corner that no river can use. */
  length: Int32Array;
}

/**
 * Finds the way down from every corner. It starts at the water and climbs, always from the lowest
 * corner it has reached, so every way leads down to the water without going round in circles.
 */
function findFlow(grid: Grid, lands: Int32Array, height: Int32Array, luck: RngStream): Flow {
  const isLand = (id: number): boolean => id !== NONE && lands[id] !== NONE;
  const down = new Array<Way | undefined>(grid.count * 2).fill(undefined);
  const length = new Int32Array(grid.count * 2).fill(NONE);
  const level = new Int32Array(grid.count * 2);
  const edge = new Heap();
  for (let corner = 0; corner < grid.count * 2; corner++) {
    const regions = around(grid, corner);
    const land = regions.filter(isLand);
    if (land.length < 2) continue;
    // A little luck makes rivers wind.
    level[corner] = land.reduce((sum, id) => sum + (height[id] ?? 0), int(luck, 240));
    if (land.length === 3 || regions.includes(NONE)) continue;
    length[corner] = 0;
    level[corner] = 0;
    edge.push(0, corner);
  }
  for (let corner = edge.pop(); corner !== undefined; corner = edge.pop()) {
    for (const way of ways(grid, corner)) {
      const { corner: up, region, edge: side } = way;
      if (up === NONE || length[up] !== NONE) continue;
      if (!isLand(region) || !isLand(across(grid, region, side))) continue;
      length[up] = (length[corner] ?? 0) + 1;
      level[up] = Math.max(level[up] ?? 0, level[corner] ?? 0);
      down[up] = { ...way, corner };
      edge.push(level[up] ?? 0, up);
    }
  }
  return { down, length };
}

/** Each round asks less of a river, for small lands where long ones do not fit. */
const ROUNDS = [
  { least: 5, high: true, apart: true },
  { least: 3, high: true, apart: true },
  { least: 3, high: false, apart: true },
  { least: 2, high: false, apart: false },
  { least: 1, high: false, apart: false },
] as const;

/** Rivers from high ground down to the sea, a lake or a larger river, shared out over the lands. */
export function makeRivers(
  grid: Grid,
  { lands }: Shape,
  { height, rank }: Heights,
  luck: RngStream,
): River[] {
  const { down, length } = findFlow(grid, lands, height, luck);
  const sizes: number[] = [];
  for (const land of lands) if (land !== NONE) sizes[land] = (sizes[land] ?? 0) + 1;
  const total = sizes.reduce((sum, size) => sum + size, 0);

  // The highest corners first, with some luck so that not every river starts on the same range.
  const sources: { corner: number; score: number; high: boolean; land: number }[] = [];
  for (let corner = 0; corner < grid.count * 2; corner++) {
    if ((length[corner] ?? NONE) < 1) continue;
    const regions = around(grid, corner);
    sources.push({
      corner,
      score: regions.reduce((sum, id) => sum + (height[id] ?? 0), int(luck, 900)),
      high: regions.some((id) => (rank[id] ?? 999) < HILLS),
      land: lands[regions[0]] ?? 0,
    });
  }
  sources.sort((a, b) => b.score - a.score || a.corner - b.corner);

  const rivers: River[] = [];
  const wet = new Uint8Array(grid.count * 2);
  const beside = new Uint8Array(grid.count);
  const run = (source: number, least: number): boolean => {
    const course: River['course'] = [];
    const corners = [source];
    for (let way = down[source]; way; way = down[way.corner]) {
      course.push([way.region, way.edge]);
      corners.push(way.corner);
      if (wet[way.corner] === 1) break;
    }
    if (course.length < least || wet[source] === 1) return false;
    const joins = wet[corners.at(-1) ?? source] === 1;
    for (const corner of corners) wet[corner] = 1;
    for (const [region, side] of course) {
      beside[region] = 1;
      beside[across(grid, region, side)] = 1;
    }
    rivers.push({ course, joins });
    return true;
  };

  const wanted = Math.ceil((total * RIVERS_PER_1000) / 1000);
  // First each land gets its share, then what did not fit goes wherever there is room.
  const share = sizes.map((size) => Math.max(1, Math.trunc((size * RIVERS_PER_1000) / 1000)));
  for (const shared of [true, false]) {
    for (const { least, high, apart } of ROUNDS) {
      for (const source of sources) {
        if (rivers.length >= wanted) return rivers;
        if (shared && (share[source.land] ?? 0) <= 0) continue;
        if (high && !source.high) continue;
        if (apart && around(grid, source.corner).some((id) => beside[id] === 1)) continue;
        if (run(source.corner, least)) share[source.land] = (share[source.land] ?? 0) - 1;
      }
    }
  }
  return rivers;
}

/** The river edges of every region, in order. A river is written down on both of its banks. */
export function riverEdges(grid: Grid, rivers: readonly River[]): number[][] {
  const edges = Array.from({ length: grid.count }, (): number[] => []);
  for (const { course } of rivers) {
    for (const [region, edge] of course) {
      edges[region]?.push(edge);
      edges[across(grid, region, edge)]?.push(oppositeEdge(edge));
    }
  }
  for (const list of edges) list.sort((a, b) => a - b);
  return edges;
}
