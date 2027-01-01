// Where the roads of the mockup run. Each begins as the curve of mockup 0.2, from region to region, and then gives way to what stands there.
import type { Cell, Point } from '../../../../game/packages/hex/src/index.ts';
import { centre } from '../../../../game/apps/client/src/render/map-units.ts';
import { measureRivers } from '../../../../game/apps/client/src/render/near-rivers.ts';
import { riverLines } from '../../../../game/apps/client/src/render/rivers.ts';
import type { SampleMap } from '../../../../game/apps/client/src/render/sample-map.ts';
import { layoutOf } from '../../../../game/apps/client/src/render/settlement-layout.ts';

export interface Way {
  points: Point[];
  /** How far along the way each point is. */
  at: number[];
  length: number;
  bridges: { from: number; to: number }[];
}
interface Room extends Point { wide: number }

const STEP = 5;
/** Nearer to the middle of a place than this, people walk where they like. */
const INSIDE = 42;
/** What stands in a camp beside its buildings, as in the game's own settlement-layout.ts. */
const FIRST = [[0, 8, 27], [-34, -12, 15], [2, -30, 16], [36, -12, 15], [-73, 32, 22], [-90, 18, 13], [-72, -40, 13], [-88, -46, 24], [-88, -14, 15], [66, 10, 19], [-14, 60, 22], [40, 34, 14], [66, -10, 13]] as const;
const SMALL = [[0, 4, 16], [4, -26, 13], [-24, -14, 13], [30, -12, 13], [24, 14, 7]] as const;

/** Circles that no road may cross. */
export const roomsOf = (map: SampleMap): Room[] => map.homes.flatMap((home) => {
  const { x, y } = centre(home.cell);
  return [...(home.first ? FIRST : SMALL), ...layoutOf(home, map).kept].map(([dx, dy, wide]) => ({ x: x + dx, y: y + dy, wide: wide + 2 }));
});

function measure(points: Point[]): Pick<Way, 'points' | 'at' | 'length'> {
  const at = [0]; points.forEach((p, i) => { const b = points[i - 1]; if (b) at.push(at[i - 1]! + Math.hypot(p.x - b.x, p.y - b.y)); });
  return { points, at, length: at.at(-1)! };
}
function even(points: Point[]): Point[] {
  const line = measure(points), many = Math.max(2, Math.round(line.length / STEP));
  return Array.from({ length: many + 1 }, (_, i) => pointAt(line, (i / many) * line.length));
}
/** The curve of mockup 0.2: it bends towards each region and passes halfway between them. */
function curve(cells: readonly Cell[]): Point[] {
  const c = cells.map(centre), out: Point[] = [c[0]!];
  for (let i = 1; i < c.length; i++) {
    const from = out.at(-1)!, bend = c[i - 1]!, to = i === c.length - 1 ? c[i]! : { x: (bend.x + c[i]!.x) / 2, y: (bend.y + c[i]!.y) / 2 };
    for (let k = 1; k <= 10; k++) { const u = k / 10; out.push({ x: (1 - u) ** 2 * from.x + 2 * u * (1 - u) * bend.x + u * u * to.x, y: (1 - u) ** 2 * from.y + 2 * u * (1 - u) * bend.y + u * u * to.y }); }
  }
  return even(out);
}

export function wayOf(cells: readonly Cell[], map: SampleMap): Way {
  const rooms = roomsOf(map); let p = curve(cells);
  const blocked = (q: Point): boolean => rooms.some((r) => Math.hypot(q.x - r.x, q.y - r.y) < r.wide);
  // Like a string: pulled straight, and pushed out of whatever stands in the way.
  for (let round = 0; round < 400; round++) {
    p = p.map((q, i) => {
      const a = p[i - 1], b = p[i + 1]; if (!a || !b) return q;
      let x = q.x + ((a.x + b.x) / 2 - q.x) * 0.5, y = q.y + ((a.y + b.y) / 2 - q.y) * 0.5;
      const far = Math.min(i, p.length - 1 - i) * STEP;
      if (far > 34) for (const r of rooms) { const d = Math.hypot(x - r.x, y - r.y) || 1; if (d < r.wide + 3) { x += ((x - r.x) / d) * (r.wide + 3 - d) * 0.6; y += ((y - r.y) / d) * (r.wide + 3 - d) * 0.6; } }
      return { x, y };
    });
    if (round % 40 === 39) p = even(p);
  }
  // It ends where the place begins: at the last free ground before its first tent or house.
  const ends = [cells[0]!, cells.at(-1)!].map(centre), isOutside = (q: Point): boolean => !blocked(q) && ends.every((e) => Math.hypot(q.x - e.x, q.y - e.y) > INSIDE);
  const first = p.findIndex(isOutside), last = p.findLastIndex(isOutside), line = measure(p.slice(first, last + 1)), toRiver = measureRivers(riverLines(map)), bridges: Way['bridges'] = [];
  let open: { from: number; to: number } | undefined;
  for (let s = 0; s <= line.length; s++) {
    if (toRiver(pointAt(line, s)) < 8) { if (open) open.to = s; else bridges.push((open = { from: s, to: s })); } else open = undefined;
  }
  return { ...line, bridges: bridges.map(({ from, to }) => ({ from: from - 3, to: to + 3 })) };
}

type Line = Pick<Way, 'points' | 'at' | 'length'>;
export function pointAt({ points, at, length }: Line, s: number): Point & { turn: number } {
  const want = Math.min(length, Math.max(0, s)); let i = at.findIndex((a) => a >= want); if (i < 1) i = 1;
  const a = points[i - 1]!, b = points[i]!, u = (want - at[i - 1]!) / (at[i]! - at[i - 1]! || 1);
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, turn: Math.atan2(b.y - a.y, b.x - a.x) };
}
