import type { Cell, Point } from '@alive/hex';
import { centre } from './map-units.ts';
import { measureRivers } from './near-rivers.ts';
import type { Line } from './road-line.ts';
import { measureLine, pointAt } from './road-line.ts';
import { coursesOf } from './road-course.ts';
import { riverLines } from './rivers.ts';
import type { MapHome, SampleMap, Terrain } from './sample-map.ts';
import type { Circle, Layout } from './settlement-layout.ts';
import { groundOf, layoutOf, roomOfCamp } from './settlement-layout.ts';

/** Tents and fire, which people walk around. */
const IN_FIRST_CAMP: readonly Circle[] = [
  ...([
    [-34, -14, 15],
    [2, -31, 16],
  ] as const),
  ...([
    [36, -12, 15],
    [0, 3, 13],
  ] as const),
];
const IN_SMALL_CAMP: readonly Circle[] = [
  ...([
    [4, -25, 13],
    [-24, -13, 13],
  ] as const),
  ...([
    [30, -11, 13],
    [0, 4, 10],
  ] as const),
];
/** Where goods lie before there is a storehouse. */
const FIRST_STORE = { x: 52, y: 20 };
const SMALL_STORE = { x: 24, y: 21 };
/** Nearer to the middle of a river than this, people would get wet feet. */
export const WET = 8;
/** A way is pulled straight and pushed aside this often. */
const ROUNDS = 90;
const STEP = 6;
const KEEP = 2;
/** How far before and after a bridge people step on to the street and leave it. */
const TO_BRIDGE = 6;

/** The ground around a place on which its people walk, measured from its fire. */
export class PlaceGround {
  readonly home: MapHome;
  readonly map: SampleMap;
  readonly middle: Point;
  readonly layout: Layout;
  /** Where people bring and fetch goods. */
  readonly store: Point;
  #solid: readonly Circle[];
  #doors: Layout['buildings'] | undefined;
  #crossings: readonly (readonly [Point, Point])[] | undefined;
  #toRiver: (at: Point) => number;
  #groundAt: (at: Point) => Terrain | undefined;

  constructor(home: MapHome, map: SampleMap) {
    this.home = home;
    this.map = map;
    this.middle = centre(home.cell);
    this.layout = layoutOf(home, map);
    this.#toRiver = measureRivers(riverLines(map));
    this.#groundAt = groundOf(map);
    this.#solid = [
      ...(home.first ? IN_FIRST_CAMP : IN_SMALL_CAMP),
      ...this.layout.buildings.map(({ x, y, size }): Circle => [x, y, 17 * size + 3]),
    ];
    const [house] = this.buildings('storehouse');
    const before = home.first ? FIRST_STORE : SMALL_STORE;
    this.store = house ? { x: house.x, y: house.y + 15 } : before;
  }

  buildings(id: string): Layout['buildings'] {
    return this.layout.buildings.filter(({ of }) => this.home.buildings[of] === id);
  }

  /** The houses where people live and that they reach on dry feet. */
  get homes(): Layout['buildings'] {
    const livedIn = this.layout.middles.length - (this.home.empty ?? 0);
    this.#doors ??= this.buildings('house').filter((house) => {
      const door = { x: house.x, y: house.y + 16 * house.size };
      const isDry = this.isReached(door) || this.#bridgeTo(this.store, door) !== undefined;
      return house.on < livedIn && isDry;
    });
    return this.#doors;
  }

  /** How far the middle of the nearest river is. Flood water counts as the river. */
  toRiver({ x, y }: Point): number {
    const at = { x: x + this.middle.x, y: y + this.middle.y };
    return this.map.flooded?.(at) ? 0 : this.#toRiver(at);
  }

  ground({ x, y }: Point): Terrain | undefined {
    return this.#groundAt({ x: x + this.middle.x, y: y + this.middle.y });
  }

  /** Whether people get there from the store on dry feet. */
  isReached(to: Point, { x, y }: Point = this.store): boolean {
    for (let i = 0; i <= 25; i++) {
      const at = { x: x + ((to.x - x) * i) / 25, y: y + ((to.y - y) * i) / 25 };
      if (this.toRiver(at) < WET || this.ground(at) === 'water') return false;
    }
    return true;
  }

  hasRoom({ x, y }: Point, wide: number): boolean {
    const free = ([a, b, r]: Circle): boolean => Math.hypot(x - a, y - b) > r + wide;
    return roomOfCamp(this.home).every(free) && this.layout.kept.every(free);
  }

  /** The way between two points around tents and houses, and over a bridge to the other bank. */
  way(from: Point, to: Point): Line {
    const bridge = this.isReached(to, from) ? undefined : this.#bridgeTo(from, to);
    if (!bridge) return this.#straightWay(from, to);
    const [on, off] = bridge;
    return measureLine([
      ...this.#straightWay(from, on).points,
      ...this.#straightWay(off, to).points,
    ]);
  }

  /** The bridge of one of the place's streets that leads there on dry feet: where to step on and off. */
  #bridgeTo(from: Point, to: Point): readonly [Point, Point] | undefined {
    this.#crossings ??= this.#findCrossings();
    return this.#crossings.find(([on, off]) => this.isReached(on, from) && this.isReached(to, off));
  }

  #findCrossings(): readonly (readonly [Point, Point])[] {
    const { more = [] } = this.home;
    if (more.length === 0) return [];
    const near = ({ x, y }: Point): Point => ({ x: x - this.middle.x, y: y - this.middle.y });
    const own = [this.home.cell, ...more.map(({ cell }) => cell)];
    const isOwn = (cell: Cell): boolean =>
      own.some(({ col, row }) => col === cell.col && row === cell.row);
    return coursesOf(this.map)
      .filter(({ cells }) => cells.length === 2 && cells.every(isOwn))
      .flatMap((street) =>
        street.bridges.flatMap(({ from, to }) => {
          const ends = [
            near(pointAt(street, from - TO_BRIDGE)),
            near(pointAt(street, to + TO_BRIDGE)),
          ];
          const [a, b] = ends as [Point, Point];
          return [[a, b] as const, [b, a] as const];
        }),
      );
  }

  /** Like a string that is pulled straight. */
  #straightWay(from: Point, to: Point): Line {
    const isOutside = (p: Point, [x, y, r]: Circle): boolean => Math.hypot(p.x - x, p.y - y) > r;
    const solid = this.#solid.filter((each) => isOutside(from, each) && isOutside(to, each));
    const many = Math.max(3, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / STEP));
    let line = Array.from({ length: many + 1 }, (_, i) => ({
      x: from.x + ((to.x - from.x) * i) / many,
      y: from.y + ((to.y - from.y) * i) / many,
    }));
    const isFree = line.every((p) => solid.every(([x, y, r]) => isOutside(p, [x, y, r + KEEP])));
    for (let round = 0; round < ROUNDS && !isFree; round++) {
      line = line.map((p, i) => {
        const [a, b] = [line[i - 1], line[i + 1]];
        if (!a || !b) return p;
        let x = p.x + ((a.x + b.x) / 2 - p.x) * 0.5;
        let y = p.y + ((a.y + b.y) / 2 - p.y) * 0.5;
        for (const [cx, cy, r] of solid) {
          const away = Math.hypot(x - cx, y - cy) || 1;
          if (away >= r + KEEP) continue;
          x += ((x - cx) / away) * (r + KEEP - away);
          y += ((y - cy) / away) * (r + KEEP - away);
        }
        return { x, y };
      });
    }
    return measureLine(line);
  }
}
