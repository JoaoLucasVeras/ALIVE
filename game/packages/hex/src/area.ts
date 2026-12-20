import type { Cell } from './coordinates.ts';
import { cellToCube, cubeToCell } from './coordinates.ts';
import { move } from './neighbours.ts';

/** How many steps apart two cells are. */
export function distance(a: Cell, b: Cell): number {
  const from = cellToCube(a);
  const to = cellToCube(b);
  return Math.max(Math.abs(from.q - to.q), Math.abs(from.r - to.r), Math.abs(from.s - to.s));
}

/** Cells exactly `radius` steps away, clockwise. Includes cells outside the map. */
export function ring(centre: Cell, radius: number): Cell[] {
  if (!Number.isInteger(radius) || radius < 0) throw new RangeError(`Bad radius: ${radius}`);
  if (radius === 0) return [{ ...centre }];
  const cells: Cell[] = [];
  let cell = move(centre, 4, radius);
  for (let edge = 0; edge < 6; edge++) {
    for (let step = 0; step < radius; step++) {
      cells.push(cell);
      cell = move(cell, edge);
    }
  }
  return cells;
}

/** The centre and every ring around it, from the inside out. */
export function spiral(centre: Cell, radius: number): Cell[] {
  const cells = ring(centre, 0);
  for (let i = 1; i <= radius; i++) cells.push(...ring(centre, i));
  return cells;
}

/** The nearest whole number to a / b, where b is above 0. Halves round up. */
function roundDivide(a: number, b: number): number {
  return Math.floor((2 * a + b) / (2 * b));
}

/** A straight line of touching cells from `a` to `b`, with both ends. */
export function line(a: Cell, b: Cell): Cell[] {
  const from = cellToCube(a);
  const to = cellToCube(b);
  const steps = distance(a, b);
  if (steps === 0) return [{ ...a }];
  return Array.from({ length: steps + 1 }, (_, i) => {
    // The exact point is these numbers divided by `steps`.
    const at = (start: number, end: number): number => start * (steps - i) + end * i;
    const exact = { q: at(from.q, to.q), r: at(from.r, to.r), s: at(from.s, to.s) };
    let q = roundDivide(exact.q, steps);
    let r = roundDivide(exact.r, steps);
    const s = roundDivide(exact.s, steps);
    // Rounding can break q + r + s = 0. The part that moved furthest is worked out again.
    const offQ = Math.abs(q * steps - exact.q);
    const offR = Math.abs(r * steps - exact.r);
    const offS = Math.abs(s * steps - exact.s);
    if (offQ > offR && offQ > offS) q = 0 - r - s;
    else if (offR > offS) r = 0 - q - s;
    return cubeToCell({ q, r, s: 0 - q - r });
  });
}
