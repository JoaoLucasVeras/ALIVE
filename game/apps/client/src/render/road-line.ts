import type { Point } from '@alive/hex';

/** A line that can be measured from its start. */
export interface Line {
  points: readonly Point[];
  /** How far along the line each point is. */
  at: readonly number[];
  length: number;
}

export function measureLine(points: readonly Point[]): Line {
  const at: number[] = [];
  let length = 0;
  points.forEach((point, i) => {
    const before = points[i - 1];
    if (before) length += Math.hypot(point.x - before.x, point.y - before.y);
    at.push(length);
  });
  return { points, at, length };
}

/** Where the line is after this distance, and which way it goes there. */
export function pointAt({ points, at, length }: Line, along: number): Point & { turn: number } {
  const wanted = Math.min(length, Math.max(0, along));
  // The first point that is not before it, found by halving.
  let [low, high] = [1, points.length - 1];
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((at[middle] ?? 0) >= wanted) high = middle;
    else low = middle + 1;
  }
  const a = points[low - 1] as Point;
  const b = points[low] as Point;
  const from = at[low - 1] ?? 0;
  const part = (wanted - from) / ((at[low] ?? 0) - from || 1);
  return {
    x: a.x + (b.x - a.x) * part,
    y: a.y + (b.y - a.y) * part,
    turn: Math.atan2(b.y - a.y, b.x - a.x),
  };
}

/** The point beside the line at this distance: to the right of its way when `side` is above 0. */
export function beside(line: Line, along: number, side: number): Point {
  const { x, y, turn } = pointAt(line, along);
  return { x: x - Math.sin(turn) * side, y: y + Math.cos(turn) * side };
}

/** The same line with points that are evenly far apart. */
export function spaceEvenly(points: readonly Point[], step: number): Point[] {
  const line = measureLine(points);
  const count = Math.max(2, Math.round(line.length / step));
  return Array.from({ length: count + 1 }, (_, i) => {
    const { x, y } = pointAt(line, (i / count) * line.length);
    return { x, y };
  });
}
