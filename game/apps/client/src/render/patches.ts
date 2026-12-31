import type { Cell, Point } from '@alive/hex';
import { centre, corners, HEX_WIDTH, RADIUS } from './map-units.ts';
import type { SampleRegion, Terrain } from './sample-map.ts';
import { cosmeticRandom } from './sample-map.ts';

export interface PlacedPatch {
  terrain: Terrain;
  shape: Point[];
  /** The edge it grows in from, where the region across has the same ground. */
  edge: number | undefined;
}

/** What was worked out for a region, and for which ground around it. A changed region is a new one. */
const made = new WeakMap<SampleRegion, { around: string; patches: readonly PlacedPatch[] }>();

/**
 * Where the smaller patches of a region lie. Ground that the region across an edge is made of grows
 * in from that edge, so a forest reaches a little over its border. Other ground lies inside.
 * `around` has the main ground across each edge, where it is known.
 */
export function placePatches(
  region: SampleRegion,
  around: readonly (Terrain | undefined)[],
): readonly PlacedPatch[] {
  const key = around.join();
  let placed = made.get(region);
  if (placed?.around !== key) {
    placed = { around: key, patches: findPlaces(region, around) };
    made.set(region, placed);
  }
  return placed.patches;
}

function findPlaces(
  { cell, patches = [] }: SampleRegion,
  around: readonly (Terrain | undefined)[],
): PlacedPatch[] {
  if (patches.length === 0) return [];
  const random = cosmeticRandom(cell.col * 6151 + cell.row * 3079 + 23);
  /** Where patches lie already, as parts of the way round. */
  const used: number[] = [];
  const room = (turn: number): number =>
    Math.min(1, ...used.map((other) => Math.abs(((turn - other + 1.5) % 1) - 0.5)));
  const roomiest = (turns: number[]): number =>
    turns.reduce((best, turn) => (room(turn) > room(best) + 1e-9 ? turn : best));
  return patches.map(({ terrain, share }) => {
    const first = Math.floor(random() * 6);
    const edges = [0, 1, 2, 3, 4, 5].map((i) => (first + i) % 6);
    const same = edges.filter((edge) => around[edge] === terrain);
    const turn = roomiest((same.length > 0 ? same : edges).map((edge) => edge / 6));
    used.push(turn);
    const edge = same.length > 0 ? Math.round(turn * 6) : undefined;
    return { terrain, edge, shape: patchShape(cell, share, edge, turn) };
  });
}

/** How large a drawn region is, in square map units. */
export const HEX_AREA = Math.abs(area(corners({ col: 0, row: 0 })));
const EDGE_MIDDLE = HEX_WIDTH / 2;
const POINTS = 40;

/**
 * The outline of a patch that covers a share (0 to 1) of a region. With an edge, it grows in from
 * the middle of that edge. Without one, it lies inside the region, `turn` of the way round.
 */
export function patchShape(
  cell: Cell,
  share: number,
  edge: number | undefined,
  turn: number,
): Point[] {
  const random = cosmeticRandom(cell.col * 5099 + cell.row * 8273 + Math.round(turn * 997) + 17);
  const middle = centre(cell);
  const wanted = share * HEX_AREA;
  const phases = [random() * 6.283, random() * 6.283, random() * 6.283] as const;
  const blob = (at: Point, radius: number): Point[] =>
    Array.from({ length: POINTS }, (_, i) => {
      const angle = (i / POINTS) * 2 * Math.PI;
      const wobble =
        1 +
        0.16 * Math.cos(2 * angle + phases[0]) +
        0.1 * Math.cos(3 * angle + phases[1]) +
        0.05 * Math.cos(5 * angle + phases[2]);
      return {
        x: at.x + Math.cos(angle) * radius * wobble,
        y: at.y + Math.sin(angle) * radius * wobble,
      };
    });
  const even = Math.sqrt(wanted / Math.PI);
  if (edge === undefined) {
    const angle = (turn + (random() - 0.5) * 0.1) * 2 * Math.PI;
    const away = Math.max(0, EDGE_MIDDLE - 3 - even * 1.28) * (0.7 + 0.3 * random());
    const at = { x: middle.x + Math.cos(angle) * away, y: middle.y + Math.sin(angle) * away };
    const shape = blob(at, even);
    // The wobble adds a little, so it is taken off again.
    return blob(at, even * Math.sqrt(wanted / Math.abs(area(shape))));
  }
  const angle = (edge * Math.PI) / 3;
  const at = {
    x: middle.x + Math.cos(angle) * EDGE_MIDDLE,
    y: middle.y + Math.sin(angle) * EDGE_MIDDLE,
  };
  // Only the half inside the region counts, so the size is found by trying.
  const hex = corners(cell);
  let small = even;
  let large = even * 3;
  for (let i = 0; i < 12; i++) {
    const half = (small + large) / 2;
    if (Math.abs(area(cutTo(blob(at, half), hex))) < wanted) small = half;
    else large = half;
  }
  // A little past the edge, so that no gap shows beside the ground it came from.
  return cutTo(blob(at, large), corners(cell, RADIUS + 1.5));
}

/** Twice the signed area is the sum over the sides. Positive for a shape drawn clockwise. */
export function area(shape: readonly Point[]): number {
  let twice = 0;
  shape.forEach((a, i) => {
    const b = shape[(i + 1) % shape.length] as Point;
    twice += a.x * b.y - b.x * a.y;
  });
  return twice / 2;
}

/** The part of a shape inside a region. */
function cutTo(shape: Point[], hex: readonly Point[]): Point[] {
  return hex.reduce((left, a, i) => {
    const b = hex[(i + 1) % hex.length] as Point;
    const inside = ({ x, y }: Point): number => (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
    return left.flatMap((point, k) => {
      const next = left[(k + 1) % left.length] as Point;
      const [here, there] = [inside(point), inside(next)];
      const kept = here >= 0 ? [point] : [];
      if (here >= 0 === there >= 0) return kept;
      const t = here / (here - there);
      return [
        ...kept,
        { x: point.x + (next.x - point.x) * t, y: point.y + (next.y - point.y) * t },
      ];
    });
  }, shape);
}
