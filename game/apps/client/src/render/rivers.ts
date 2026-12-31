import type { Point } from '@alive/hex';
import { cellEdge } from '@alive/hex';
import { centre, HEX_UNITS, RADIUS } from './map-units.ts';
import type { SampleMap } from './sample-map.ts';
import { cosmeticRandom } from './sample-map.ts';

/** A river to draw: a smooth line that bends towards each point in turn. */
export interface RiverLine {
  points: Point[];
  width: number;
}

/** The width of the mockup's own river, which is also the most a river can have. */
const WIDEST = 12;
/** How far a bend may be moved, so that rivers do not follow the hexes too neatly. */
const LOOSE = 7;
/** How far a river runs on into the sea or lake where it ends: past the light band of the coast. */
const INTO_WATER = 34;

interface Corner extends Point {
  key: string;
  next: Corner[];
  /** The middle of a region of water that this corner touches. */
  water?: Point;
}

const made = new WeakMap<SampleMap, readonly RiverLine[]>();

/** Every river of a map, larger ones first where two meet. The same list for the same map. */
export function riverLines(map: SampleMap): readonly RiverLine[] {
  let lines = made.get(map);
  if (!lines) made.set(map, (lines = findLines(map)));
  return lines;
}

/** For a map whose rivers are those of an older one, so that nothing about them is done again. */
export function keepRivers(from: SampleMap, to: SampleMap): void {
  made.set(to, riverLines(from));
}

function findLines(map: SampleMap): RiverLine[] {
  const lines: RiverLine[] = [];
  if (map.river.length > 0) {
    const points = map.river.map(centre);
    // One bend is moved a little, as in the mockup, to pass beside the town.
    const bend = points[4];
    if (bend) points[4] = { x: bend.x - 18, y: bend.y + 10 };
    lines.push({ points, width: WIDEST });
  }
  return [...lines, ...linesAlongEdges(findCorners(map))];
}

/** The corners that rivers pass, joined up. A generated river runs along the edges of regions. */
function findCorners({ regions }: SampleMap): Map<string, Corner> {
  const corners = new Map<string, Corner>();
  const at = ({ x, y }: Point): Corner => {
    const key = `${x},${y}`;
    let corner = corners.get(key);
    if (!corner) {
      const random = cosmeticRandom(Math.abs(x * 7919 + y * 104729) + 5);
      corner = {
        key,
        x: x / HEX_UNITS + (random() - 0.5) * 2 * LOOSE,
        y: y / HEX_UNITS + (random() - 0.5) * 2 * LOOSE,
        next: [],
      };
      corners.set(key, corner);
    }
    return corner;
  };
  for (const { cell, rivers = [] } of regions) {
    for (const edge of rivers) {
      const [from, to] = cellEdge(cell, edge).map(at) as [Corner, Corner];
      // Both banks list the same river.
      if (from.next.includes(to)) continue;
      from.next.push(to);
      to.next.push(from);
    }
  }
  if (corners.size === 0) return corners;
  for (const { cell, terrain } of regions) {
    if (terrain !== 'water') continue;
    for (let edge = 0; edge < 6; edge++) {
      const [{ x, y }] = cellEdge(cell, edge);
      const corner = corners.get(`${x},${y}`);
      if (corner) corner.water ??= centre(cell);
    }
  }
  return corners;
}

/**
 * Follows rivers up from where they end. At every fork the longer arm is the river itself, and the
 * other one is a smaller river that joins it. Where the end is not known yet, any end will do.
 */
function linesAlongEdges(corners: ReadonlyMap<string, Corner>): RiverLine[] {
  const lines: RiverLine[] = [];
  const all = [...corners.values()];
  const ends = [
    ...all.filter(({ water }) => water),
    ...all.filter(({ next }) => next.length === 1),
    ...all,
  ];
  const seen = new Set<Corner>();
  for (const end of ends) {
    if (seen.has(end)) continue;
    const { up, length } = climb(end, seen);
    const mouths: { from: Corner; meets?: Point }[] = [{ from: end }];
    for (let mouth = mouths.pop(); mouth; mouth = mouths.pop()) {
      const course = [mouth.from];
      const forks: [at: number, from: Corner][] = [];
      for (let here = up.get(mouth.from); here?.[0]; here = up.get(here[0])) {
        const [longest, ...others] = here;
        for (const other of others) forks.push([course.length - 1, other]);
        course.push(longest);
      }
      const points: Point[] = course.map(({ x, y }) => ({ x, y }));
      const { water } = mouth.from;
      if (mouth.meets) points.unshift(mouth.meets);
      else if (water) points.unshift(towards(mouth.from, water, INTO_WATER));
      const added = points.length - course.length;
      for (const [i, from] of forks) mouths.push({ from, meets: onCurve(points, i + added) });
      if (points.length < 2) continue;
      // Wider the longer it is, counted in regions, as in mockup 0.2.
      const regions = ((length.get(mouth.from) ?? 0) * RADIUS) / 97;
      lines.push({ points: points.reverse(), width: Math.min(WIDEST, 6 + regions * 0.5) });
    }
  }
  return lines;
}

/** Everything upstream of a corner: for each corner the ways up, longest first, and how long. */
function climb(
  end: Corner,
  seen: Set<Corner>,
): { up: Map<Corner, Corner[]>; length: Map<Corner, number> } {
  const up = new Map<Corner, Corner[]>();
  const order = [end];
  seen.add(end);
  for (const corner of order) {
    const ways = corner.next.filter((next) => !seen.has(next));
    for (const way of ways) seen.add(way);
    up.set(corner, ways);
    order.push(...ways);
  }
  const length = new Map<Corner, number>();
  for (const corner of order.reverse()) {
    const ways = up.get(corner) ?? [];
    const far = (way: Corner): number => length.get(way) ?? 0;
    ways.sort((a, b) => far(b) - far(a));
    length.set(corner, 1 + (ways[0] ? far(ways[0]) : 0));
  }
  return { up, length };
}

/** Where the drawn line passes a point it bends towards. */
function onCurve(points: readonly Point[], i: number): Point {
  const at = points[i] as Point;
  const before = points[i - 1] ?? at;
  const after = points[i + 1] ?? at;
  return {
    x: (before.x + 6 * at.x + after.x) / 8,
    y: (before.y + 6 * at.y + after.y) / 8,
  };
}

function towards(from: Point, to: Point, distance: number): Point {
  const part = distance / Math.hypot(to.x - from.x, to.y - from.y);
  return { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part };
}
