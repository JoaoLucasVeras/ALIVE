import type { Point } from '@alive/hex';
import { cellToId } from '@alive/hex';
import type { PlaceGround } from './place-ground.ts';
import type { Course } from './road-course.ts';
import { coursesOf } from './road-course.ts';
import type { Line } from './road-line.ts';
import { measureLine } from './road-line.ts';
import type { MapHome, SampleMap } from './sample-map.ts';

/** The roads from one place to another that has no third one between them. */
export interface TradeWay {
  to: MapHome;
  roads: readonly { course: Course; turned: boolean }[];
}

const known = new WeakMap<readonly Course[], { homes: readonly MapHome[]; ways: Ways }>();
type Ways = ReadonlyMap<number, readonly TradeWay[]>;

/** For each place the ways to its neighbours along finished roads, by the id of the place. */
export function tradeWays(map: SampleMap): Ways {
  const courses = coursesOf(map);
  const old = known.get(courses);
  if (old?.homes === map.homes) return old.ways;
  const homes = new Map(map.homes.map((home) => [cellToId(map.size, home.cell), home]));
  const from = new Map<number, { to: number; course: Course; turned: boolean }[]>();
  for (const course of courses) {
    const [first, last] = [course.cells[0], course.cells.at(-1)];
    if (!first || !last || course.links.some(({ done }) => done !== undefined)) continue;
    const [a, b] = [cellToId(map.size, first), cellToId(map.size, last)];
    from.set(a, [...(from.get(a) ?? []), { to: b, course, turned: false }]);
    from.set(b, [...(from.get(b) ?? []), { to: a, course, turned: true }]);
  }
  const ways = new Map<number, readonly TradeWay[]>();
  for (const [start, home] of homes) {
    const found: TradeWay[] = [];
    const seen = new Set([start]);
    // Forks are passed through, and other places are not.
    const open: { at: number; roads: TradeWay['roads'] }[] = [{ at: start, roads: [] }];
    for (let next = open.shift(); next; next = open.shift()) {
      for (const { to, ...road } of from.get(next.at) ?? []) {
        if (seen.has(to)) continue;
        seen.add(to);
        const roads = [...next.roads, road];
        const there = homes.get(to);
        if (there) found.push({ to: there, roads });
        else open.push({ at: to, roads });
      }
    }
    if (found.length > 0) ways.set(home.id, found);
  }
  known.set(courses, { homes: map.homes, ways });
  return ways;
}

/** From one store to the other, along the roads between them. */
export function storeToStore(a: PlaceGround, b: PlaceGround, { roads }: TradeWay): Line {
  const road = roads.flatMap(({ course, turned }, i) => {
    const points = turned ? [...course.points].reverse() : course.points;
    return i === 0 ? points : points.slice(1);
  });
  const inside = (here: PlaceGround, to: Point | undefined): Point[] => {
    const { middle, store } = here;
    if (!to) return [];
    return here
      .way(store, { x: to.x - middle.x, y: to.y - middle.y })
      .points.map(({ x, y }) => ({ x: x + middle.x, y: y + middle.y }));
  };
  return measureLine([
    ...inside(a, road[0]).slice(0, -1),
    ...road,
    ...inside(b, road.at(-1)).reverse().slice(1),
  ]);
}
