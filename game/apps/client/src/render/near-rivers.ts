import type { Point } from '@alive/hex';
import type { RiverLine } from './rivers.ts';

/** Farther away than this, a river does not matter to anything that stands on the land. */
const REACH = 40;
/** The land is cut into squares, so that only the parts of rivers close by are measured. */
const SQUARE = 80;
const PARTS = 5;

type Part = readonly [from: Point, to: Point];

const measures = new WeakMap<readonly RiverLine[], (at: Point) => number>();

/** Measures how far a point is from the middle of the nearest river, up to `REACH`. */
export function measureRivers(lines: readonly RiverLine[]): (at: Point) => number {
  let measure = measures.get(lines);
  if (!measure)
    measures.set(lines, (measure = measureLines(lines.map(({ points }) => drawnCurve(points)))));
  return measure;
}

/** The same for any lines, given by their points. */
export function measureLines(lines: readonly (readonly Point[])[]): (at: Point) => number {
  const squares = new Map<string, Part[]>();
  const square = (value: number): number => Math.floor(value / SQUARE);
  const add = (part: Part): void => {
    const [{ x: ax, y: ay }, { x: bx, y: by }] = part;
    for (let i = square(Math.min(ax, bx) - REACH); i <= square(Math.max(ax, bx) + REACH); i++) {
      for (let k = square(Math.min(ay, by) - REACH); k <= square(Math.max(ay, by) + REACH); k++) {
        const list = squares.get(`${i},${k}`);
        if (list) list.push(part);
        else squares.set(`${i},${k}`, [part]);
      }
    }
  };
  for (const curve of lines) {
    for (let i = 1; i < curve.length; i++) add([curve[i - 1] as Point, curve[i] as Point]);
  }
  return ({ x, y }) => {
    let nearest = REACH;
    for (const part of squares.get(`${square(x)},${square(y)}`) ?? []) {
      nearest = Math.min(nearest, toPart(x, y, part));
    }
    return nearest;
  };
}

/** The line as it is drawn: it bends towards each point and passes halfway between them. */
function drawnCurve(points: readonly Point[]): Point[] {
  const curve = points.slice(0, 1);
  points.forEach((to, i) => {
    const bend = points[i - 1];
    const from = curve.at(-1);
    if (!bend || !from) return;
    const end = { x: (bend.x + to.x) / 2, y: (bend.y + to.y) / 2 };
    for (let k = 1; k <= PARTS; k++) {
      const u = k / PARTS;
      const [a, b, c] = [(1 - u) ** 2, 2 * u * (1 - u), u * u];
      curve.push({
        x: a * from.x + b * bend.x + c * end.x,
        y: a * from.y + b * bend.y + c * end.y,
      });
    }
  });
  return [...curve, ...points.slice(-1)];
}

function toPart(x: number, y: number, [a, b]: Part): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const along = ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1);
  const u = Math.min(1, Math.max(0, along));
  return Math.hypot(a.x + dx * u - x, a.y + dy * u - y);
}
