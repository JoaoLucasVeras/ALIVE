import type { Cell, Point } from '@alive/hex';
import { cellCorners } from '@alive/hex';
import { regionsAround } from './changes.ts';
import { centre, HEX_UNITS } from './map-units.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';

/** One side of a region where a people's land ends. */
export interface BorderEdge {
  cell: Cell;
  edge: number;
}

/** A line along a border, with the people's land on its right. */
export interface BorderLine {
  points: Point[];
  /** Whether it comes back to where it began. */
  closed: boolean;
}

/**
 * Where the land of a people ends. Next to land that nobody sees today there is no border, as the
 * player does not know who holds what lies there.
 */
export function borderEdges(
  map: SampleMap,
  land: readonly SampleRegion[],
  owner: SampleRegion['owner'],
): BorderEdge[] {
  return land.flatMap(({ cell }) =>
    regionsAround(map, cell).flatMap((other, edge) => {
      const ends = !other || (other.owner !== owner && isKnown(other));
      return ends ? [{ cell, edge }] : [];
    }),
  );
}

const isKnown = ({ owner, fog }: SampleRegion): boolean => fog === 'clear' || owner !== undefined;

/** Joins edges into lines, moved a little into the land they go around, as in mockup 0.2. */
export function borderLines(edges: readonly BorderEdge[], inset: number): BorderLine[] {
  const key = ({ x, y }: Point): string => `${x},${y}`;
  // Three regions meet at a corner, so one people's border leaves a corner only once.
  const next = new Map<string, { from: Point; to: Point }>();
  const ends = new Set<string>();
  for (const { cell, edge } of edges) {
    const corners = cellCorners(cell);
    const from = corners[edge] as Point;
    const to = corners[(edge + 1) % 6] as Point;
    next.set(key(from), { from, to });
    ends.add(key(to));
  }
  const lines: BorderLine[] = [];
  const follow = (start: string): void => {
    const points: Point[] = [];
    let at = start;
    for (let side = next.get(at); side; side = next.get(at)) {
      next.delete(at);
      if (points.length === 0) points.push(side.from);
      points.push(side.to);
      at = key(side.to);
    }
    const closed = at === start;
    if (closed) points.pop();
    lines.push({ points: moveIn(points, closed, inset), closed });
  };
  // Lines with loose ends first. What is left goes round and round.
  for (const start of [...next.keys()]) if (!ends.has(start)) follow(start);
  for (const start of [...next.keys()]) if (next.has(start)) follow(start);
  return lines;
}

function moveIn(points: readonly Point[], closed: boolean, inset: number): Point[] {
  const { length } = points;
  return points.map((point, i) => {
    const before = points[closed ? (i + length - 1) % length : i - 1] ?? point;
    const after = points[closed ? (i + 1) % length : i + 1] ?? point;
    const x = after.y - before.y;
    const y = before.x - after.x;
    const long = Math.hypot(x, y) || 1;
    return {
      x: point.x / HEX_UNITS - (x / long) * inset,
      y: point.y / HEX_UNITS - (y / long) * inset,
    };
  });
}

/** The middle of an edge, moved into the land, and the way into the land from there. */
export function insideEdge({ cell, edge }: BorderEdge, inset: number): { at: Point; way: Point } {
  const corners = cellCorners(cell);
  const [a, b] = [corners[edge] as Point, corners[(edge + 1) % 6] as Point];
  const middle = { x: (a.x + b.x) / 2 / HEX_UNITS, y: (a.y + b.y) / 2 / HEX_UNITS };
  const { x, y } = centre(cell);
  const long = Math.hypot(x - middle.x, y - middle.y);
  const way = { x: (x - middle.x) / long, y: (y - middle.y) / long };
  return { at: { x: middle.x + way.x * inset, y: middle.y + way.y * inset }, way };
}
