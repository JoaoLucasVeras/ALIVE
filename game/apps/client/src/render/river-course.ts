import type { Point } from '@alive/hex';
import type { RiverLine } from './rivers.ts';

/** A point of a river as it is drawn. */
export interface RiverPoint extends Point {
  width: number;
  /** How far along its river it is. */
  along: number;
}

const PARTS = 8;

/** The river as it is drawn, as many points close together. */
export function courseOf({ points, width }: RiverLine): RiverPoint[] {
  const all: Point[] = points.slice(0, 1);
  points.forEach((to, i) => {
    const bend = points[i - 1];
    const from = all.at(-1);
    if (!bend || !from) return;
    const end = { x: (bend.x + to.x) / 2, y: (bend.y + to.y) / 2 };
    for (let k = 1; k <= PARTS; k++) {
      const u = k / PARTS;
      const [a, b, c] = [(1 - u) ** 2, 2 * u * (1 - u), u * u];
      all.push({ x: a * from.x + b * bend.x + c * end.x, y: a * from.y + b * bend.y + c * end.y });
    }
  });
  all.push(...points.slice(-1));
  let along = 0;
  return all.map(({ x, y }, i) => {
    const before = all[i - 1];
    if (before) along += Math.hypot(x - before.x, y - before.y);
    return { x, y, width, along };
  });
}

/** The stretches of a river whose points are all good. */
export function stretchesOf<P>(course: readonly P[], isGood: (point: P) => boolean): P[][] {
  const stretches: P[][] = [];
  let open = false;
  for (const point of course) {
    const good = isGood(point);
    if (good && !open) stretches.push([]);
    if (good) stretches.at(-1)?.push(point);
    open = good;
  }
  return stretches.filter(({ length }) => length > 1);
}
