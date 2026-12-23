import type { Cell, Cube } from './coordinates.ts';
import { cellToCube, cubeToCell } from './coordinates.ts';
import type { GridSize } from './grid.ts';
import { isInside } from './grid.ts';

/**
 * Directions and edges share their numbers: 0 is east, then clockwise: 1 south-east,
 * 2 south-west, 3 west, 4 north-west, 5 north-east.
 */
export const DIRECTIONS: readonly Cube[] = [
  { q: 1, r: 0, s: -1 },
  { q: 0, r: 1, s: -1 },
  { q: -1, r: 1, s: 0 },
  { q: -1, r: 0, s: 1 },
  { q: 0, r: -1, s: 1 },
  { q: 1, r: -1, s: 0 },
];

export function direction(index: number): Cube {
  const found = DIRECTIONS[index];
  if (!found) throw new RangeError(`Directions go from 0 to 5: ${index}`);
  return found;
}

/** The edge of the neighbour that touches this edge. */
export function oppositeEdge(edge: number): number {
  direction(edge);
  return (edge + 3) % 6;
}

export function move(cell: Cell, edge: number, steps = 1): Cell {
  const from = cellToCube(cell);
  const step = direction(edge);
  return cubeToCell({
    q: from.q + step.q * steps,
    r: from.r + step.r * steps,
    s: from.s + step.s * steps,
  });
}

/** All six neighbours in edge order, whether or not they are on the map. */
export function neighbours(cell: Cell): Cell[] {
  return DIRECTIONS.map((_, edge) => move(cell, edge));
}

export function neighboursInside(size: GridSize, cell: Cell): Cell[] {
  return neighbours(cell).filter((next) => isInside(size, next));
}

/**
 * The same by region id, in edge order. For daily work over every region: it makes no cells on the
 * way, so it is several times as fast.
 */
export function neighbourIds({ cols, rows }: GridSize, id: number): number[] {
  const col = id % cols;
  const row = (id - col) / cols;
  // Odd rows sit half a hex to the right.
  const right = col + (row & 1);
  const ids: number[] = [];
  const add = (c: number, r: number): void => {
    if (c >= 0 && r >= 0 && c < cols && r < rows) ids.push(r * cols + c);
  };
  add(col + 1, row);
  add(right, row + 1);
  add(right - 1, row + 1);
  add(col - 1, row);
  add(right - 1, row - 1);
  add(right, row - 1);
  return ids;
}

/** Which edge of `from` touches `to`, or undefined when they are not neighbours. */
export function edgeBetween(from: Cell, to: Cell): number | undefined {
  const a = cellToCube(from);
  const b = cellToCube(to);
  const edge = DIRECTIONS.findIndex((step) => step.q === b.q - a.q && step.r === b.r - a.r);
  return edge < 0 ? undefined : edge;
}
