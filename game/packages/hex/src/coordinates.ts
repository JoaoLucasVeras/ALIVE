/**
 * Three ways to name the same hex. Hexes stand on a point, and odd rows sit half a hex to the
 * right. Everything in this package is a whole number, so the simulation can use it.
 */

/** Column and row. The map stores regions this way. */
export interface Cell {
  col: number;
  row: number;
}

/** Axial: two of the three cube directions. */
export interface Axial {
  q: number;
  r: number;
}

/** Cube: `q + r + s` is always 0. Best for distances, rings and lines. */
export interface Cube extends Axial {
  s: number;
}

/** 1 for odd rows, 0 for even rows, also above the map where rows are negative. */
const odd = (row: number): number => row & 1;

export function cellToAxial({ col, row }: Cell): Axial {
  return { q: col - (row - odd(row)) / 2, r: row };
}

export function axialToCell({ q, r }: Axial): Cell {
  return { col: q + (r - odd(r)) / 2, row: r };
}

export function axialToCube({ q, r }: Axial): Cube {
  return { q, r, s: 0 - q - r };
}

export function cubeToAxial({ q, r }: Cube): Axial {
  return { q, r };
}

export function cellToCube(cell: Cell): Cube {
  return axialToCube(cellToAxial(cell));
}

export function cubeToCell(cube: Cube): Cell {
  return axialToCell(cube);
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a.col === b.col && a.row === b.row;
}
