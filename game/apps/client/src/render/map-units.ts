import type { Cell, Point } from '@alive/hex';
import { cellCentre, cellCorners, HEX_HALF_WIDTH, HEX_RADIUS } from '@alive/hex';

/** The hex package counts in half units, so that corners are whole numbers. */
export const HEX_UNITS = 2;
/** A drawn hex is 56 units from its centre to a corner, as in the mockup. */
export const RADIUS = HEX_RADIUS / HEX_UNITS;

export const HEX_WIDTH = (2 * HEX_HALF_WIDTH) / HEX_UNITS;

export function centre(cell: Cell): Point {
  const { x, y } = cellCentre(cell);
  return { x: x / HEX_UNITS, y: y / HEX_UNITS };
}

/** The corners of a hex, drawn a little larger or smaller than it is. */
export function corners(cell: Cell, radius = RADIUS): Point[] {
  const middle = centre(cell);
  const scale = radius / RADIUS;
  return cellCorners(cell).map(({ x, y }) => ({
    x: middle.x + (x / HEX_UNITS - middle.x) * scale,
    y: middle.y + (y / HEX_UNITS - middle.y) * scale,
  }));
}
