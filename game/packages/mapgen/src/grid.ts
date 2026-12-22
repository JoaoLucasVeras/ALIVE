import type { GridSize } from '@alive/hex';
import { cellToId, idToCell, isInside, neighbours } from '@alive/hex';

/** Marks a neighbour that is off the map, and a region that belongs to no land. */
export const NONE = -1;

/** The map's regions with their neighbours worked out once, because every step asks for them. */
export interface Grid {
  size: GridSize;
  count: number;
  /** Six for each region, by edge. `NONE` past the end of the map. */
  near: Int32Array;
}

export function makeGrid(size: GridSize): Grid {
  const count = size.cols * size.rows;
  const near = new Int32Array(count * 6);
  for (let id = 0; id < count; id++) {
    neighbours(idToCell(size, id)).forEach((cell, edge) => {
      near[id * 6 + edge] = isInside(size, cell) ? cellToId(size, cell) : NONE;
    });
  }
  return { size, count, near };
}

/** The region across an edge, or `NONE`. */
export function across({ near }: Grid, id: number, edge: number): number {
  return id === NONE ? NONE : (near[id * 6 + edge] ?? NONE);
}

/**
 * For each region, how many steps it is from the nearest one that `from` accepts, up to `limit`.
 * With `through`, steps only go through regions that it accepts.
 */
export function stepsFrom(
  grid: Grid,
  from: (id: number) => boolean,
  limit: number,
  through?: (id: number) => boolean,
): Int32Array {
  const steps = new Int32Array(grid.count).fill(limit);
  let edge: number[] = [];
  for (let id = 0; id < grid.count; id++) {
    if (!from(id)) continue;
    steps[id] = 0;
    edge.push(id);
  }
  for (let step = 1; step < limit && edge.length > 0; step++) {
    const next: number[] = [];
    for (const id of edge) {
      for (let side = 0; side < 6; side++) {
        const other = across(grid, id, side);
        if (other === NONE || steps[other] !== limit) continue;
        if (through && !through(other)) continue;
        steps[other] = step;
        next.push(other);
      }
    }
    edge = next;
  }
  return steps;
}
