import type { Cell } from '@alive/hex';
import type { Camera } from './camera.ts';
import { centre, HEX_WIDTH, RADIUS } from './map-units.ts';

/** How many regions wide and high the pieces of a map are. */
export interface PieceSize {
  cols: number;
  rows: number;
}

/** A block of regions that is drawn, and shown or hidden, together. */
export interface Piece<Row> {
  regions: Row[];
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Cuts a map into pieces, row by row. The regions of a piece stay in the order they came in. */
export function cutIntoPieces<Row extends { cell: Cell }>(
  regions: readonly Row[],
  { cols, rows }: PieceSize,
): Piece<Row>[] {
  const pieces = new Map<string, Piece<Row>>();
  for (const region of regions) {
    const col = Math.floor(region.cell.col / cols) * cols;
    const row = Math.floor(region.cell.row / rows) * rows;
    const key = `${col},${row}`;
    let piece = pieces.get(key);
    if (!piece) {
      const { x, y } = centre({ col, row });
      // Every second row begins half a hex to the right. A little more, as hexes are drawn larger.
      piece = {
        regions: [],
        left: x - HEX_WIDTH / 2 - 1,
        top: y - RADIUS - 1,
        right: x + cols * HEX_WIDTH + 1,
        bottom: y + (rows - 1) * 1.5 * RADIUS + RADIUS + 1,
      };
      pieces.set(key, piece);
    }
    piece.regions.push(region);
  }
  return [...pieces.values()];
}

/** Whether any of a box is on the screen. `spare` is how far its drawing may stick out. */
export function isOnScreen(
  { left, top, right, bottom }: Pick<Piece<never>, 'left' | 'top' | 'right' | 'bottom'>,
  { x, y, zoom, width, height }: Pick<Camera, 'x' | 'y' | 'zoom' | 'width' | 'height'>,
  spare = 0,
): boolean {
  const across = width / 2 / zoom + spare;
  const down = height / 2 / zoom + spare;
  return left < x + across && right > x - across && top < y + down && bottom > y - down;
}
