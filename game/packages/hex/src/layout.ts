import type { Cell } from './coordinates.ts';
import { direction } from './neighbours.ts';

/**
 * Where hexes sit on the plane, in whole map units. y grows downward. The centre of cell 0,0 is
 * at 0,0. A true hex has a half-width of 0.8660 times its radius; 97 / 112 is 0.8661.
 */
export const HEX_HALF_WIDTH = 97;
export const HEX_RADIUS = 112;
export const ROW_HEIGHT = 168;

export interface Point {
  x: number;
  y: number;
}

export function cellCentre({ col, row }: Cell): Point {
  return { x: HEX_HALF_WIDTH * (2 * col + (row & 1)), y: ROW_HEIGHT * row };
}

const CORNERS: readonly Point[] = [
  { x: HEX_HALF_WIDTH, y: -HEX_RADIUS / 2 },
  { x: HEX_HALF_WIDTH, y: HEX_RADIUS / 2 },
  { x: 0, y: HEX_RADIUS },
  { x: -HEX_HALF_WIDTH, y: HEX_RADIUS / 2 },
  { x: -HEX_HALF_WIDTH, y: -HEX_RADIUS / 2 },
  { x: 0, y: -HEX_RADIUS },
];

/** The six corners, clockwise from the upper right. */
export function cellCorners(cell: Cell): Point[] {
  const { x, y } = cellCentre(cell);
  return CORNERS.map((corner) => ({ x: x + corner.x, y: y + corner.y }));
}

/** The two ends of an edge. Edge numbers are the same as direction numbers. */
export function cellEdge(cell: Cell, edge: number): [Point, Point] {
  direction(edge);
  const corners = cellCorners(cell);
  return [corners[edge] as Point, corners[(edge + 1) % 6] as Point];
}

/** The cell a point is in: the one whose centre is nearest. Ties go to the lower row and column. */
export function cellAt({ x, y }: Point): Cell {
  const nearRow = Math.floor(y / ROW_HEIGHT);
  let best: Cell = { col: 0, row: 0 };
  let bestDistance = Infinity;
  for (let row = nearRow; row <= nearRow + 1; row++) {
    const nearCol = Math.floor((x - HEX_HALF_WIDTH * (row & 1)) / (2 * HEX_HALF_WIDTH));
    for (let col = nearCol; col <= nearCol + 1; col++) {
      const centre = cellCentre({ col, row });
      const away = (centre.x - x) ** 2 + (centre.y - y) ** 2;
      if (away < bestDistance) {
        best = { col, row };
        bestDistance = away;
      }
    }
  }
  return best;
}
