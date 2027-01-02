import type { Point } from '@alive/hex';
import { centre } from './map-units.ts';
import { measureRivers } from './near-rivers.ts';
import type { Line } from './road-line.ts';
import { measureLine } from './road-line.ts';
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

/** The ground around a place on which its people walk, measured from its fire. */
export class PlaceGround {
  readonly home: MapHome;
  readonly map: SampleMap;
  readonly middle: Point;
  readonly layout: Layout;
  /** Where people bring and fetch goods. */
  readonly store: Point;
  #solid: readonly Circle[];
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

  /** How far the middle of the nearest river is. Flood water counts as the river. */
  toRiver({ x, y }: Point): number {
    const at = { x: x + this.middle.x, y: y + this.middle.y };
    return this.map.flooded?.(at) ? 0 : this.#toRiver(at);
  }

  ground({ x, y }: Point): Terrain | undefined {
    return this.#groundAt({ x: x + this.middle.x, y: y + this.middle.y });
  }

  /** Whether people get there from the store on dry feet. */
  isReached(to: Point): boolean {
    const { x, y } = this.store;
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

  /** The way between two points around tents and houses, like a string that is pulled straight. */
  way(from: Point, to: Point): Line {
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
