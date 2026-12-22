import type { RngStream } from '@alive/data/rng';
import { int } from '@alive/data/rng';
import type { Cell, GridSize } from '@alive/hex';
import { cellToId, distance, idToCell, spiral } from '@alive/hex';
import type { Grid } from './grid.ts';
import { across, NONE, stepsFrom } from './grid.ts';
import { Heap } from './heap.ts';
import { noise } from './noise.ts';
import type { LandShape, MapSettings } from './settings.ts';
import {
  LAND_PER_LAKE,
  LAND_PERCENT,
  LAND_REGIONS,
  OCEAN_WIDTH,
  OVERSEAS_PERCENT,
  SEA_BETWEEN,
} from './settings.ts';

/** The land across the ocean is always the first land. */
export const OVERSEAS = 0;

export interface Shape {
  /** The land each region belongs to, counted from 0, or `NONE` for water. */
  lands: Int32Array;
  lake: Uint8Array;
}

/** Sea that is always left along the ends of the map. */
const MARGIN = 2;
/** The land across the ocean starts this far down the map, in percent, where it is warm. */
const OVERSEAS_FROM = 62;
/** How much a region gains for each side that is land already. It keeps coasts from fraying. */
const FILL = 38;
/** How much a region loses for each step nearer to the end of the map than `CLEAR`. */
const CROWDED = 45;
const CLEAR = 6;

/** Enclosed water of more regions than this is no lake. */
const LARGEST_LAKE = 24;
/** New lakes lie at least this many steps from other water. */
const SHORE = 3;

/** Marks a region that is near two pieces of land. */
const TWO = -2;

/** One piece of land while it grows. */
interface Growing {
  start: Cell;
  /** About how far it will reach, in regions. */
  radius: number;
  wanted: number;
  /** How far down the map it may go. */
  fromRow: number;
  has: number;
  edge: Heap;
}

/** The map's size: wide enough for its land, in the proportions of mockup 0.2. */
export function gridSize({ size, shape }: MapSettings): GridSize {
  const total = Math.ceil((LAND_REGIONS[size] * 100) / LAND_PERCENT[shape]);
  const cols = Math.ceil(Math.sqrt((total * 100) / 68));
  return { cols, rows: Math.ceil(total / cols) };
}

/**
 * Decides what is land, sea and lake. Each land grows from one region, a region at a time, so it is
 * always in one piece and has exactly the size it should. Gives nothing if the land did not fit.
 */
export function shapeLand(grid: Grid, settings: MapSettings, luck: RngStream): Shape | undefined {
  const { size, count } = grid;
  const { shape } = settings;
  const total = LAND_REGIONS[settings.size];
  const overseas = Math.round((total * OVERSEAS_PERCENT) / 100);
  const lakes = Math.round(total / LAND_PER_LAKE);
  const lakeSizes = Array.from({ length: lakes }, () => 1 + int(luck, 4));
  const wet = lakeSizes.reduce((sum, regions) => sum + regions, 0);

  const lands = new Int32Array(count).fill(NONE);
  const rough = outline(grid, luck);

  const far = placeOverseas(size, overseas, luck);
  if (!grow(grid, lands, rough, [far], 0, () => true, luck)) return undefined;
  const ocean = stepsFrom(grid, (id) => lands[id] === OVERSEAS, OCEAN_WIDTH + 1);
  const free = (id: number): boolean => (ocean[id] ?? 0) > OCEAN_WIDTH;

  const pieces = placeLands(size, shape, total - overseas + wet, free, luck);
  if (!pieces) return undefined;
  const order = grow(grid, lands, rough, [far, ...pieces], SEA_BETWEEN[shape], free, luck);
  if (!order) return undefined;
  if (!fillInlandSeas(grid, lands, order)) return undefined;
  // Giving land back to the sea can, very rarely, cut a piece in two.
  if (countLands(grid, lands) !== pieces.length + 1) return undefined;

  const lake = new Uint8Array(count);
  for (const ids of enclosedWater(grid, lands)) for (const id of ids) lake[id] = 1;
  return dig(grid, lands, lake, lakeSizes, luck) ? { lands, lake } : undefined;
}

/** Where land would rather be: large bays and headlands, with a ragged coast on top. */
function outline(grid: Grid, luck: RngStream): Int32Array {
  const { cols, rows } = grid.size;
  const large = noise(grid, luck, Math.max(8, Math.trunc(cols / 7)));
  const small = noise(grid, luck, 4);
  return large.map((value, id) => {
    const { col, row } = idToCell(grid.size, id);
    const end = Math.min(col, row, cols - 1 - col, rows - 1 - row);
    return value + Math.trunc((small[id] ?? 0) / 2) - Math.max(0, CLEAR - end) * CROWDED;
  });
}

/** How far apart two regions are in a straight line, in thousandths of a region. */
function straight(a: Cell, b: Cell): number {
  const across = 2 * (a.col - b.col) + (a.row & 1) - (b.row & 1);
  const down = a.row - b.row;
  return Math.floor(Math.sqrt((across * across + 3 * down * down) * 250_000));
}

/** The radius of a round piece of land with this many regions. */
function reach(regions: number): number {
  return Math.max(1, Math.floor(Math.sqrt(regions / 3)));
}

function growing(start: Cell, wanted: number, fromRow = MARGIN): Growing {
  return { start, radius: reach(wanted), wanted, fromRow, has: 0, edge: new Heap() };
}

/** In the warm south, against the west or the east end of the map. */
function placeOverseas({ cols, rows }: GridSize, wanted: number, luck: RngStream): Growing {
  const fromRow = Math.ceil((rows * OVERSEAS_FROM) / 100);
  const inset = MARGIN + Math.max(1, Math.trunc(Math.sqrt(wanted) / 3));
  const row = Math.trunc((fromRow + rows - MARGIN) / 2) + int(luck, 3) - 1;
  const west = int(luck, 2) === 0;
  return growing({ col: west ? inset : cols - 1 - inset, row }, wanted, fromRow);
}

/** Picks where each continent or island starts and how large it gets. */
function placeLands(
  size: GridSize,
  shape: LandShape,
  total: number,
  free: (id: number) => boolean,
  luck: RngStream,
): Growing[] | undefined {
  const pieces =
    shape === 'continent'
      ? 1
      : shape === 'continents'
        ? 2 + Math.min(3, Math.trunc(total / 1500)) + int(luck, 2)
        : Math.round(total / 65) + int(luck, 3);
  // Starts stay clear of the ends of the map, so that land is not cut off straight there.
  const margin = MARGIN + 1 + Math.trunc((reach(Math.trunc(total / pieces)) * 2) / 3);
  const room: Cell[] = [];
  for (let id = 0; id < size.cols * size.rows; id++) {
    const cell = idToCell(size, id);
    if (free(id) && inMargin(size, cell, shape === 'continent' ? MARGIN : margin)) room.push(cell);
  }
  if (room.length === 0) return undefined;
  if (shape === 'continent') return [growing(middle(room, luck), total)];

  const starts: Cell[] = [];
  while (starts.length < pieces) {
    // Of a few tries, the one furthest from the others, so the map is used evenly.
    let best = pickCell(room, luck);
    let furthest = -1;
    for (let i = 0; i < 12; i++) {
      const cell = pickCell(room, luck);
      const gap = starts.reduce((least, start) => Math.min(least, distance(start, cell)), 9999);
      if (gap > furthest) [best, furthest] = [cell, gap];
    }
    starts.push(best);
  }
  // Some large and some small: continents differ a little, islands a lot.
  const weights = starts.map(() =>
    shape === 'continents' ? 75 + int(luck, 51) : 25 + Math.trunc(int(luck, 13) ** 2),
  );
  const sum = weights.reduce((a, b) => a + b, 0);
  const wanted = weights.map((weight) => Math.trunc((total * weight) / sum));
  // Rounding down leaves a few regions over. The first lands take one more each.
  const over = total - wanted.reduce((a, b) => a + b, 0);
  return starts.map((start, i) => growing(start, (wanted[i] ?? 0) + (i < over ? 1 : 0)));
}

function middle(cells: readonly Cell[], luck: RngStream): Cell {
  const mean = (of: (cell: Cell) => number): number =>
    Math.trunc(cells.reduce((sum, cell) => sum + of(cell), 0) / cells.length);
  return { col: mean((c) => c.col) + int(luck, 5) - 2, row: mean((c) => c.row) + int(luck, 3) - 1 };
}

function pickCell(cells: readonly Cell[], luck: RngStream): Cell {
  return cells[int(luck, cells.length)] as Cell;
}

function inMargin({ cols, rows }: GridSize, { col, row }: Cell, margin: number): boolean {
  return col >= margin && row >= margin && col < cols - margin && row < rows - margin;
}

/**
 * Grows every piece side by side until each has the regions it wants. Gives the regions in the
 * order they became land, or nothing if they do not fit.
 */
function grow(
  grid: Grid,
  lands: Int32Array,
  rough: Int32Array,
  pieces: readonly Growing[],
  apart: number,
  free: (id: number) => boolean,
  luck: RngStream,
): number[] | undefined {
  const { size } = grid;
  const order: number[] = [];
  const straits = noise(grid, luck, 5);
  // The piece with land so near a region that no other may take it. Near two of them, none may.
  const near = new Int32Array(grid.count).fill(NONE);
  const open = (id: number, piece: number): boolean => {
    const cell = idToCell(size, id);
    const { fromRow } = pieces[piece] as Growing;
    const held = near[id];
    return (
      lands[id] === NONE &&
      free(id) &&
      inMargin(size, cell, MARGIN) &&
      cell.row >= fromRow &&
      (held === NONE || held === piece)
    );
  };
  const offer = (id: number, piece: number): void => {
    if (id === NONE || !open(id, piece)) return;
    const { start, radius, edge } = pieces[piece] as Growing;
    let sides = 0;
    for (let side = 0; side < 6; side++) {
      if (lands[across(grid, id, side)] === piece) sides++;
    }
    const far = Math.trunc((straight(start, idToCell(size, id)) * 9) / (20 * radius));
    edge.push(far - (rough[id] ?? 0) - sides * FILL, id);
  };
  const take = (id: number, piece: number): void => {
    lands[id] = piece;
    (pieces[piece] as Growing).has++;
    order.push(id);
    // Wider in some places than in others, or two lands that meet would leave a straight strait.
    const gap = apart > 0 && (straits[id] ?? 0) > 520 ? apart + 1 : apart;
    for (const cell of spiral(idToCell(size, id), gap)) {
      const other = inMargin(size, cell, 0) ? cellToId(size, cell) : NONE;
      if (other === NONE || near[other] === piece) continue;
      near[other] = near[other] === NONE ? piece : TWO;
    }
    for (let side = 0; side < 6; side++) offer(across(grid, id, side), piece);
  };

  // The piece with the smallest part of its regions goes next. One that is boxed in stops.
  const turns = new Heap();
  const wait = (piece: number): void => {
    const { has, wanted } = pieces[piece] as Growing;
    turns.push(Math.trunc((has * 10_000) / wanted), piece);
  };
  let left = 0;
  pieces.forEach(({ start, has, wanted }, piece) => {
    if (has > 0) return;
    left += wanted;
    const id = cellToId(size, start);
    if (!open(id, piece)) return;
    take(id, piece);
    left--;
    wait(piece);
  });
  while (left > 0) {
    const next = turns.pop();
    if (next === undefined) return undefined;
    const { edge } = pieces[next] as Growing;
    let id = edge.pop();
    while (id !== undefined && !open(id, next)) id = edge.pop();
    if (id === undefined) continue;
    take(id, next);
    left--;
    wait(next);
  }
  return order;
}

/** All regions that can be reached from one without leaving those that `inside` accepts. */
function flood(
  grid: Grid,
  from: number,
  seen: Uint8Array,
  inside: (id: number) => boolean,
): number[] {
  const found = [from];
  seen[from] = 1;
  for (let i = 0; i < found.length; i++) {
    for (let side = 0; side < 6; side++) {
      const other = across(grid, found[i] as number, side);
      if (other === NONE || seen[other] === 1 || !inside(other)) continue;
      seen[other] = 1;
      found.push(other);
    }
  }
  return found;
}

/** Every stretch of water that cannot reach the ends of the map. */
function enclosedWater(grid: Grid, lands: Int32Array): number[][] {
  const seen = new Uint8Array(grid.count);
  const isWater = (id: number): boolean => lands[id] === NONE;
  flood(grid, 0, seen, isWater);
  const found: number[][] = [];
  for (let id = 0; id < grid.count; id++) {
    if (seen[id] === 0 && isWater(id)) found.push(flood(grid, id, seen, isWater));
  }
  return found;
}

function countLands(grid: Grid, lands: Int32Array): number {
  const seen = new Uint8Array(grid.count);
  let count = 0;
  for (let id = 0; id < grid.count; id++) {
    if (seen[id] === 1 || lands[id] === NONE) continue;
    flood(grid, id, seen, (other) => lands[other] === lands[id]);
    count++;
  }
  return count;
}

/**
 * Land can close around a large piece of sea. Too large for a lake, it becomes land, and as many of
 * the regions that became land last turn to water again. That can close off water once more, so it
 * looks again. False if that does not end.
 */
function fillInlandSeas(grid: Grid, lands: Int32Array, order: number[]): boolean {
  for (let round = 0; round < 6; round++) {
    const large = enclosedWater(grid, lands).filter((ids) => ids.length > LARGEST_LAKE);
    if (large.length === 0) return true;
    for (const ids of large) {
      // Lands are far apart, so all of the shore is one land.
      const shore = ids
        .flatMap((id) => [0, 1, 2, 3, 4, 5].map((side) => lands[across(grid, id, side)] ?? NONE))
        .find((land) => land !== NONE);
      for (const id of ids) lands[id] = shore ?? NONE;
      for (const id of order.splice(-ids.length)) lands[id] = NONE;
    }
  }
  return false;
}

/** Spreads water from one region over those that `inland` allows, as far as there is room. */
function pool(
  grid: Grid,
  start: number,
  wanted: number,
  inland: Uint8Array,
  luck: RngStream,
): number[] {
  const wet = [start];
  while (wet.length < wanted) {
    const beside = wet.flatMap((id) =>
      [0, 1, 2, 3, 4, 5]
        .map((side) => across(grid, id, side))
        .filter((other) => inland[other] === 1 && !wet.includes(other)),
    );
    if (beside.length === 0) break;
    wet.push(beside[int(luck, beside.length)] as number);
  }
  return wet;
}

/** Turns inland regions into lakes, well away from the sea and from each other. */
function dig(
  grid: Grid,
  lands: Int32Array,
  lake: Uint8Array,
  sizes: readonly number[],
  luck: RngStream,
): boolean {
  // Never across the ocean: that land is small, and keeps every region it was given.
  const steps = stepsFrom(grid, (id) => lands[id] === NONE, SHORE);
  const inland = Uint8Array.from(steps, (far, id) =>
    far === SHORE && lands[id] !== OVERSEAS ? 1 : 0,
  );
  let room = [...inland.keys()];
  for (const wanted of sizes) {
    let wet: number[] = [];
    while (wet.length < wanted) {
      room = room.filter((id) => inland[id] === 1);
      if (room.length === 0) return false;
      wet = pool(grid, room[int(luck, room.length)] as number, wanted, inland, luck);
      // Too little room there, so no other lake starts there.
      if (wet.length < wanted) for (const id of wet) inland[id] = 0;
    }
    for (const id of wet) {
      lands[id] = NONE;
      lake[id] = 1;
      for (const cell of spiral(idToCell(grid.size, id), SHORE - 1)) {
        inland[cellToId(grid.size, cell)] = 0;
      }
    }
  }
  return true;
}
