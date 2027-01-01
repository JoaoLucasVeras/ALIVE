import type { Point } from '@alive/hex';
import { cellToId, isInside, neighbours } from '@alive/hex';
import { DESIGN } from '../session/design-data.ts';
import type { Placed } from './dress.ts';
import { luckOf } from './dress.ts';
import type { PlaceGround } from './place-ground.ts';
import type { SampleRegion } from './sample-map.ts';

/** What stands on a region, to find trees and rocks. */
export type StandingOn = (region: SampleRegion) => readonly Placed[];

const WORKSHOPS = new Map(DESIGN.recipes.map(({ id, building }) => [id, building]));
const TREES = /^(warm:)?(leafy|fir|snowFir)/;
const ROCKS = /^(warm:)?(hill|peak)/;
/** Work that is done at the water, each at its own places along it. */
const AT_WATER = ['fish', 'clay', 'reeds'];
/** The bushes of mockup 0.1. */
const FIRST_BUSHES: readonly Point[] = [
  { x: -62, y: 36 },
  { x: -76, y: 26 },
  { x: -50, y: 52 },
];
const FIRST_SCHOOL = { x: 40, y: 34 };
const BESIDE = [
  [14, 0],
  [-14, 0],
  [0, 12],
  [0, -12],
] as const;

/** The regions where people of a place find this: the nearest first. Stone may lie farther off. */
export function regionsFor({ home, map }: PlaceGround, far: boolean): SampleRegion[] {
  const near = [home.cell, ...neighbours(home.cell)];
  const cells = far ? [...near, ...near.flatMap((cell) => neighbours(cell))] : near;
  const regions = cells
    .filter((cell) => isInside(map.size, cell))
    .map((cell) => map.regions[cellToId(map.size, cell)]);
  return [...new Set(regions)].filter((region) => region !== undefined);
}

/**
 * Good places for a job around a settlement, the nearest first. They are looked for one by one, as
 * most places need only a few.
 */
export function* workSpots(key: string, here: PlaceGround, on: StandingOn): Generator<Point> {
  const { first } = here.home;
  const workshop = WORKSHOPS.get(key);
  if (workshop) {
    yield* here.buildings(workshop).map(({ x, y, size }) => ({ x: x - 4, y: y + 15 * size + 4 }));
    return;
  }
  const isReached = (at: Point): boolean => here.isReached(at);
  if (key === 'grain') {
    const inFields = here.layout.fields.flatMap(({ x, y }) => [
      { x: x - 4, y: y - 2 },
      { x: x + 4, y: y + 4 },
    ]);
    yield* inFields.filter(isReached);
  } else if (key === 'berries' && first) {
    yield* FIRST_BUSHES;
  } else if (key === 'learn') {
    if (first) yield FIRST_SCHOOL;
    else yield* ring(here, 18, 90).filter((at) => here.hasRoom(at, 10) && here.toRiver(at) > 20);
  } else if (key === 'wood' || key === 'stone') {
    const wood = key === 'wood';
    const found = regionsFor(here, !wood)
      .flatMap(on)
      .filter(({ name }) => (wood ? TREES : ROCKS).test(name))
      .map(({ x, y, size }) => ({
        x: x - here.middle.x - (wood ? 8 : 4) * size,
        y: y - here.middle.y + (wood ? 1 : 11 * size),
      }));
    yield* apart(nearestFirst(found), 13, isReached);
  } else {
    const all = nearestFirst(ring(here, 40, 150).filter((at) => here.hasRoom(at, 5)));
    const at = AT_WATER.indexOf(key);
    if (at >= 0) {
      yield* everyOther(
        apart(all, 13, (p) => isAtWater(here, p) && here.isReached(p)),
        3,
        at,
      );
    } else if (key === 'game') {
      yield* apart(all, 26, (p) => here.ground(p) === 'forest' && here.isReached(p));
    } else {
      const open = (p: Point): boolean =>
        here.ground(p) === 'plains' && here.toRiver(p) > 18 && here.isReached(p);
      yield* everyOther(apart(all, 20, open), 2, key === 'berries' ? 0 : 1);
    }
  }
}

const isAtWater = (here: PlaceGround, { x, y }: Point): boolean =>
  here.toRiver({ x, y }) < 13 ||
  BESIDE.some(([a, b]) => here.ground({ x: x + a, y: y + b }) === 'water');

const nearestFirst = (all: Point[]): Point[] =>
  all.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));

/** Those that are good, and far enough from each one before them. */
function* apart(all: Point[], wide: number, isGood: (at: Point) => boolean): Generator<Point> {
  const kept: Point[] = [];
  for (const at of all) {
    if (!kept.every(({ x, y }) => Math.hypot(x - at.x, y - at.y) > wide) || !isGood(at)) continue;
    kept.push(at);
    yield at;
  }
}

/** One of each few, so that two jobs do not meet at the same places. */
function* everyOther(all: Iterable<Point>, of: number, take: number): Generator<Point> {
  let i = 0;
  for (const at of all) if (i++ % of === take) yield at;
}

/** Points in circles around the fire, turned another way for every place. */
function ring({ home }: PlaceGround, from: number, to: number): Point[] {
  const start = luckOf(home.cell.col, home.cell.row, 54) * 6.28;
  const points: Point[] = [];
  for (let away = from; away < to; away += 6) {
    for (let i = 0; i < 28; i++) {
      const angle = start + (i / 28) * 6.283 + away;
      points.push({ x: Math.cos(angle) * away, y: Math.sin(angle) * away * 0.9 });
    }
  }
  return points;
}
