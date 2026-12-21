import type { Cell } from './coordinates.ts';

/** The map's size. The map does not wrap: past its edges there is nothing. */
export interface GridSize {
  cols: number;
  rows: number;
}

export function isInside(size: GridSize, { col, row }: Cell): boolean {
  return col >= 0 && row >= 0 && col < size.cols && row < size.rows;
}

/** A region's id: its place when the map is read row by row. */
export function cellToId(size: GridSize, cell: Cell): number {
  if (!isInside(size, cell)) throw new RangeError(`Outside the map: ${cell.col},${cell.row}`);
  return cell.row * size.cols + cell.col;
}

export function idToCell(size: GridSize, id: number): Cell {
  if (!Number.isInteger(id) || id < 0 || id >= size.cols * size.rows) {
    throw new RangeError(`No region has the id ${id}`);
  }
  const col = id % size.cols;
  return { col, row: (id - col) / size.cols };
}
