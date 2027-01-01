import type { Cell, Point } from '@alive/hex';
import { cellAt } from '@alive/hex';
import { centre, HEX_UNITS, HEX_WIDTH, RADIUS } from './map-units.ts';
import type { Room } from './road-course.ts';

/** The land is cut into squares of this size, and the way goes from square to square. */
const GRID = 8;
/** What a step costs, where 1 is open ground. A way through houses is found only if all else fails. */
const COST = { blocked: 25, river: 3 };

interface Obstacles {
  rooms: readonly Room[];
  isDry: (at: Point) => boolean;
  toRiver: (at: Point) => number;
  /** The places at both ends. Roads may lead into those. */
  ends: readonly (Point | undefined)[];
}

/** The shortest way through these regions around everything that stands there. */
export function detour(
  cells: readonly Cell[],
  { rooms, isDry, toRiver, ends }: Obstacles,
): Point[] {
  const middles = cells.map(centre);
  const [start, goal] = [middles[0], middles.at(-1)];
  if (!start || !goal) return [];
  const left = Math.min(...middles.map(({ x }) => x)) - HEX_WIDTH / 2;
  const top = Math.min(...middles.map(({ y }) => y)) - RADIUS;
  const cols = Math.ceil((Math.max(...middles.map(({ x }) => x)) + HEX_WIDTH / 2 - left) / GRID);
  const rows = Math.ceil((Math.max(...middles.map(({ y }) => y)) + RADIUS - top) / GRID);
  const through = new Set(cells.map(({ col, row }) => `${col},${row}`));
  const pointOf = (id: number): Point => ({
    x: left + ((id % cols) + 0.5) * GRID,
    y: top + (Math.floor(id / cols) + 0.5) * GRID,
  });
  const idOf = ({ x, y }: Point): number =>
    Math.min(rows - 1, Math.floor((y - top) / GRID)) * cols + Math.floor((x - left) / GRID);
  const costs = new Map<number, number>();
  const costOf = (id: number): number => {
    let cost = costs.get(id);
    if (cost === undefined) {
      const at = pointOf(id);
      const { col, row } = cellAt({ x: at.x * HEX_UNITS, y: at.y * HEX_UNITS });
      if (!through.has(`${col},${row}`) || !isDry(at)) cost = Infinity;
      else if (ends.some((end) => end && Math.hypot(at.x - end.x, at.y - end.y) < 30)) cost = 1;
      else if (rooms.some(({ x, y, wide }) => Math.hypot(at.x - x, at.y - y) < wide + 3))
        cost = COST.blocked;
      else cost = toRiver(at) < GRID ? COST.river : 1;
      costs.set(id, cost);
    }
    return cost;
  };

  const from = idOf(start);
  const to = idOf(goal);
  const before = new Map<number, number>();
  const best = new Map([[from, 0]]);
  const done = new Set<number>();
  // Costs are small, so the squares wait in one list for each whole number.
  const waiting: number[][] = [[from]];
  for (let cost = 0; cost < waiting.length && !done.has(to); cost++) {
    for (const id of waiting[cost] ?? []) {
      if (done.has(id)) continue;
      done.add(id);
      for (const [dx, dy] of AROUND) {
        const col = (id % cols) + dx;
        const row = Math.floor(id / cols) + dy;
        if (col < 0 || row < 0 || col >= cols || row >= rows) continue;
        const next = row * cols + col;
        const total = (best.get(id) ?? 0) + costOf(next) * Math.hypot(dx, dy);
        if (!Number.isFinite(total) || total >= (best.get(next) ?? Infinity)) continue;
        best.set(next, total);
        before.set(next, id);
        const list = Math.max(cost + 1, Math.floor(total));
        (waiting[list] ??= []).push(next);
      }
    }
  }
  const way: Point[] = [goal];
  for (let id = before.get(to); id !== undefined && id !== from; id = before.get(id)) {
    way.push(pointOf(id));
  }
  return [...way, start].reverse();
}

const AROUND = [-1, 0, 1].flatMap((dy) =>
  [-1, 0, 1].flatMap((dx) => (dx || dy ? [[dx, dy] as const] : [])),
);
