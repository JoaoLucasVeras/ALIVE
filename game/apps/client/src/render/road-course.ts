import type { Cell, Point } from '@alive/hex';
import { cellAt, cellToId, isInside } from '@alive/hex';
import { looksSame, regionsAround } from './changes.ts';
import { centre, HEX_UNITS, RADIUS } from './map-units.ts';
import { natureOf } from './nature.ts';
import { measureRivers } from './near-rivers.ts';
import { placePatches } from './patches.ts';
import type { Chain } from './road-chains.ts';
import { chainsOf } from './road-chains.ts';
import { detour } from './road-detour.ts';
import type { Line } from './road-line.ts';
import { measureLine, pointAt, spaceEvenly } from './road-line.ts';
import { riverLines } from './rivers.ts';
import type { MapHome, SampleMap, SampleRegion } from './sample-map.ts';
import type { Circle } from './settlement-layout.ts';
import { layoutOf, roomOfCamp } from './settlement-layout.ts';

/** Where a road runs on the map. */
export interface Course extends Chain, Line {
  key: string;
  /** Where it crosses rivers, as distances from its start. */
  bridges: readonly { from: number; to: number }[];
}
/** Ground that a road goes around. */
export interface Room extends Point {
  wide: number;
  /** How far a road may come into it where there is no better way. */
  brush: number;
}

const STEP = 5;
/** Nearer to the middle of a place than this, people walk where they like. */
const INSIDE = 42;
/** How far from its middle a place can have buildings. */
const REACH = 130;
/** The line is pulled straight and pushed aside this often. */
const ROUNDS = 400;
/** After so many rounds its points are spread evenly again. */
const ROUNDS_TOGETHER = 40;
const NEAR = 30;
const NONE = new Float64Array();
const LOOSE_END = 34;
/** Roads keep this far from whatever stands there. */
const KEEP = 3;
/** A camp has room to walk between its things, and a building less. */
const BRUSH = { camp: 14, building: 6 };
const RIVER = 8;
/** Where a road should not run along a river, and how long a bridge may be. */
const BANK = 16;
const LONG_BRIDGE = 36;

const courses = new WeakMap<object, readonly Course[]>();
/** What was worked out, with everything it came from. */
const made = new Map<string, { from: From; course: Course }>();
const MOST_KEPT = 2000;
interface From {
  places: readonly object[];
  regions: readonly (SampleRegion | undefined)[];
}

/**
 * The course of every road on a map. Each is the curve of mockup 0.2 that gives way to houses,
 * tents, fields and mountains. It comes from the map alone, so the same world always looks the same.
 */
export function coursesOf(map: SampleMap): readonly Course[] {
  if (!map.roadLinks?.length) return [];
  let all = courses.get(map);
  if (!all) courses.set(map, (all = chainsOf(map).map((chain) => courseOf(chain, map))));
  return all;
}

/**
 * Works out the courses of a map ahead of time, at least one and more while `goOn` says so. Tells
 * whether all are done.
 */
export function prepareCourses(map: SampleMap, goOn: () => boolean): boolean {
  if (!map.roadLinks?.length || courses.has(map)) return true;
  let worked = false;
  for (const chain of chainsOf(map)) {
    const { key, near, from } = inputsOf(chain, map);
    if (known(key, from)) continue;
    if (worked && !goOn()) return false;
    remember(key, from, { key, ...chain, ...run(chain.cells, near, map) });
    worked = true;
  }
  return true;
}

function courseOf(chain: Chain, map: SampleMap): Course {
  const { key, near, from } = inputsOf(chain, map);
  const old = known(key, from);
  if (old) return { ...old, ...chain };
  return remember(key, from, { key, ...chain, ...run(chain.cells, near, map) });
}

function inputsOf({ cells }: Chain, map: SampleMap): { key: string; near: MapHome[]; from: From } {
  const near = homesNear(cells, map);
  return {
    key: `${map.size.cols}:${cells.map((cell) => cellToId(map.size, cell)).join()}`,
    near,
    from: {
      places: near.flatMap((home) => [layoutOf(home, map), roomOfCamp(home)]),
      regions: cells.flatMap((cell) => [
        map.regions[cellToId(map.size, cell)],
        ...regionsAround(map, cell),
      ]),
    },
  };
}

function known(key: string, from: From): Course | undefined {
  const old = made.get(key);
  return old && isSame(old.from, from) ? old.course : undefined;
}

function remember(key: string, from: From, course: Course): Course {
  if (made.size >= MOST_KEPT) made.clear();
  made.set(key, { from, course });
  return course;
}

const isSame = (a: From, b: From): boolean =>
  a.places.length === b.places.length &&
  a.places.every((place, i) => place === b.places[i]) &&
  a.regions.every((region, i) => {
    const other = b.regions[i];
    return region === other || (region !== undefined && looksSame(region, other));
  });

function homesNear(cells: readonly Cell[], { homes }: SampleMap): MapHome[] {
  const middles = cells.map(centre);
  return homes.filter(({ cell, more = [] }) =>
    [cell, ...more.map((region) => region.cell)]
      .map(centre)
      .some(({ x, y }) => middles.some((at) => Math.hypot(at.x - x, at.y - y) < REACH + RADIUS)),
  );
}

function run(
  cells: readonly Cell[],
  homes: readonly MapHome[],
  map: SampleMap,
): Line & Pick<Course, 'bridges'> {
  const toRiver = measureRivers(riverLines(map));
  const rooms = [
    ...homes.flatMap((home) => {
      const { x, y } = centre(home.cell);
      const room =
        (brush: number) =>
        ([left, top, wide]: Circle): Room => ({ x: x + left, y: y + top, wide: wide + 2, brush });
      return [
        ...roomOfCamp(home).map(room(BRUSH.camp)),
        ...layoutOf(home, map).kept.map(room(BRUSH.building)),
      ];
    }),
    ...peaksOn(cells, homes, map),
  ];
  /** Whether it runs through something. `deep` leaves out what it only brushes against. */
  const isBlocked = (at: Point, deep = false): boolean =>
    rooms.some(
      ({ x, y, wide, brush }) => Math.hypot(at.x - x, at.y - y) < wide - (deep ? brush : 0),
    );
  const hasWater = cells.some((cell) =>
    regionsAround(map, cell).some((other) => other?.terrain === 'water'),
  );
  const isDry = (at: Point): boolean => {
    if (!hasWater) return true;
    const cell = cellAt({ x: at.x * HEX_UNITS, y: at.y * HEX_UNITS });
    if (!isInside(map.size, cell)) return false;
    return map.regions[cellToId(map.size, cell)]?.terrain !== 'water';
  };
  /** The place at an end. Where there is none, the road goes on to the middle of the region. */
  const placeAt = (cell: Cell | undefined): Point | undefined =>
    homes.some((home) => home.cell.col === cell?.col && home.cell.row === cell.row) && cell
      ? centre(cell)
      : undefined;
  const [start, end] = [placeAt(cells[0]), placeAt(cells.at(-1))];

  const settle = (points: readonly Point[], rivers: boolean) => {
    const ground = { rooms, ...(hasWater && { isDry }), ...(rivers && { toRiver }) };
    const line = measureLine(trim(pull(points, ground), start, end, isBlocked));
    const bridges = bridgesOn(line, toRiver);
    const wrong =
      line.points.filter((at) => isBlocked(at, true) || !isDry(at)).length +
      bridges.reduce((sum, { from, to }) => sum + Math.max(0, to - from - LONG_BRIDGE) / STEP, 0);
    return { line, bridges, wrong };
  };
  const curve = curveThrough(cells);
  let best = settle(curve, false);
  // Something lies right across it, or it runs along a river. Then it looks for a better way.
  if (best.wrong > 0) {
    const around = detour(cells, { rooms, isDry, toRiver, ends: [start, end] });
    for (const points of [curve, spaceEvenly(around, STEP)]) {
      const other = settle(points, true);
      if (other.wrong < best.wrong) best = other;
    }
  }
  return { ...best.line, bridges: best.bridges };
}

/** The way of somebody on foot between two regions that touch. It gives way to the same things as a road. */
export function footpath(from: Cell, to: Cell, map: SampleMap): Line {
  return run([from, to], homesNear([from, to], map), map);
}

/** The curve of mockup 0.2: it bends towards each region and passes halfway between them. */
function curveThrough(cells: readonly Cell[]): Point[] {
  const middles = cells.map(centre);
  const points = middles.slice(0, 1);
  middles.forEach((to, i) => {
    const bend = middles[i - 1];
    const from = points.at(-1);
    if (!bend || !from) return;
    const last = i === middles.length - 1;
    const end = last ? to : { x: (bend.x + to.x) / 2, y: (bend.y + to.y) / 2 };
    for (let k = 1; k <= 10; k++) {
      const u = k / 10;
      const [a, b, c] = [(1 - u) ** 2, 2 * u * (1 - u), u * u];
      points.push({
        x: a * from.x + b * bend.x + c * end.x,
        y: a * from.y + b * bend.y + c * end.y,
      });
    }
  });
  return spaceEvenly(points, STEP);
}

interface Ground {
  rooms: readonly Room[];
  /** Left out where there is no water near. */
  isDry?: (at: Point) => boolean;
  /** Given when the line has to cross rivers by the shortest way, and not run along them. */
  toRiver?: (at: Point) => number;
}

/** Like a string: pulled straight, and pushed out of whatever stands in the way. */
function pull(course: readonly Point[], ground: Ground): Point[] {
  let points = [...course];
  for (let round = 0; round < ROUNDS; round += ROUNDS_TOGETHER) {
    points = spaceEvenly(pullSome(points, ground), STEP);
  }
  return points;
}

/** This runs thousands of times for a road, so it works on plain numbers and makes no objects. */
function pullSome(points: readonly Point[], { rooms, isDry, toRiver }: Ground): Point[] {
  const last = points.length - 1;
  let xs = Float64Array.from(points, ({ x }) => x);
  let ys = Float64Array.from(points, ({ y }) => y);
  let [nextX, nextY] = [xs.slice(), ys.slice()];
  // A point does not get far in so few rounds, so most of what stands there never matters to it.
  const near = points.map(({ x, y }, i) =>
    Math.min(i, last - i) * STEP > LOOSE_END
      ? Float64Array.from(
          rooms
            .filter(
              (room) => (x - room.x) ** 2 + (y - room.y) ** 2 < (room.wide + KEEP + NEAR) ** 2,
            )
            .flatMap((room) => [room.x, room.y, room.wide + KEEP]),
        )
      : NONE,
  );
  for (let round = 0; round < ROUNDS_TOGETHER; round++) {
    for (let i = 1; i < last; i++) {
      const [oldX, oldY] = [xs[i] as number, ys[i] as number];
      let x = oldX + (((xs[i - 1] as number) + (xs[i + 1] as number)) / 2 - oldX) * 0.5;
      let y = oldY + (((ys[i - 1] as number) + (ys[i + 1] as number)) / 2 - oldY) * 0.5;
      const around = near[i] as Float64Array;
      for (let k = 0; k < around.length; k += 3) {
        const dx = x - (around[k] as number);
        const dy = y - (around[k + 1] as number);
        const wide = around[k + 2] as number;
        const square = dx * dx + dy * dy;
        if (square >= wide * wide) continue;
        const away = Math.sqrt(square) || 1;
        x += (dx / away) * (wide - away) * 0.6;
        y += (dy / away) * (wide - away) * 0.6;
      }
      if (toRiver && round % 4 === 0) ({ x, y } = awayFromRiver({ x, y }, toRiver));
      // Pulled straight, it would cut across a bay.
      const dry = !isDry || isDry({ x, y });
      nextX[i] = dry ? x : oldX;
      nextY[i] = dry ? y : oldY;
    }
    [xs, nextX, ys, nextY] = [nextX, xs, nextY, ys];
  }
  return points.map((_, i) => ({ x: xs[i] as number, y: ys[i] as number }));
}

/** Points on both banks are pushed apart, so a road that crosses does so at a right angle. */
function awayFromRiver({ x, y }: Point, toRiver: (at: Point) => number): Point {
  const away = toRiver({ x, y });
  if (away >= BANK) return { x, y };
  const dx = toRiver({ x: x + 1, y }) - toRiver({ x: x - 1, y });
  const dy = toRiver({ x, y: y + 1 }) - toRiver({ x, y: y - 1 });
  const steep = Math.hypot(dx, dy);
  if (steep < 0.5) return { x, y };
  const push = ((BANK - away) * 0.9) / steep;
  return { x: x + dx * push, y: y + dy * push };
}

/** A road ends where a place begins: at the last free ground before its houses and tents. */
function trim(
  points: readonly Point[],
  start: Point | undefined,
  end: Point | undefined,
  isBlocked: (at: Point, deep?: boolean) => boolean,
): readonly Point[] {
  const half = points.length >> 1;
  /** Where the road begins if it is followed from one end. */
  const from = (place: Point | undefined, at: (i: number) => Point): number => {
    if (!place) return 0;
    const isIn = (i: number, deep?: boolean): boolean => {
      const away = Math.hypot(at(i).x - place.x, at(i).y - place.y);
      return away <= INSIDE || (away < REACH && isBlocked(at(i), deep));
    };
    // It may brush against things on its way, but not run through any.
    let first = half;
    while (first > 0 && !isIn(first - 1, true)) first--;
    while (first < half && isIn(first)) first++;
    return first;
  };
  const first = from(start, (i) => points[i] as Point);
  const last = from(end, (i) => points[points.length - 1 - i] as Point);
  const left = points.slice(first, points.length - last);
  // Two full places side by side leave no room. Then a short piece shows that they are joined.
  return left.length > 2 ? left : points.slice(half - 1, half + 2);
}

function bridgesOn(line: Line, toRiver: (at: Point) => number): Course['bridges'] {
  const bridges: { from: number; to: number }[] = [];
  let wet = false;
  for (let along = 0; along <= line.length; along++) {
    const bridge = bridges.at(-1);
    if (toRiver(pointAt(line, along)) >= RIVER) wet = false;
    else if (wet && bridge) bridge.to = along + 3;
    else {
      wet = true;
      bridges.push({ from: along - 3, to: along + 3 });
    }
  }
  return bridges;
}

/** Hills and mountains on its way. Around a place they already give way to its houses. */
function peaksOn(cells: readonly Cell[], homes: readonly MapHome[], map: SampleMap): Room[] {
  const toRiver = measureRivers(riverLines(map));
  return cells.flatMap((cell) => {
    const region = map.regions[cellToId(map.size, cell)];
    if (!region || homes.some((home) => home.cell.col === cell.col && home.cell.row === cell.row))
      return [];
    const around = regionsAround(map, cell).map((other) => other?.terrain);
    const ground = { patches: placePatches(region, around), toRiver, reeds: true };
    return natureOf(region, ground).standing.flatMap(({ kind, x, y, size }): Room[] =>
      kind === 'hill' || kind === 'mountain'
        ? [{ x, y: y - 4 * size, wide: 16 * size, brush: BRUSH.building }]
        : [],
    );
  });
}
