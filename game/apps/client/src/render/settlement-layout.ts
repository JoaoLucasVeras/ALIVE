import type { Cell, Point } from '@alive/hex';
import { cellAt, cellToId, isInside, neighbours } from '@alive/hex';
import type { BuildingLook } from './building-looks.ts';
import { lookOf } from './building-looks.ts';
import { regionsAround } from './changes.ts';
import type { Placed } from './dress.ts';
import { luckOf } from './dress.ts';
import { sameData } from '../session/same-data.ts';
import { centre, HEX_UNITS } from './map-units.ts';
import { groundAt } from './nature.ts';
import { measureRivers } from './near-rivers.ts';
import type { PlacedPatch } from './patches.ts';
import { placePatches } from './patches.ts';
import { riverLines } from './rivers.ts';
import type { MapHome, SampleMap, SampleRegion, Terrain } from './sample-map.ts';

/** Where the buildings of a place stand, measured from its fire. */
export interface Layout {
  /** In the order they were begun. */
  buildings: Part[];
  fields: Part[];
  /** Ground where no tree, hill or mountain stands. */
  kept: Circle[];
  /** How far down the lowest building reaches. */
  bottom: number;
  /** The middle of each region it covers, oldest first. The first is its fire. */
  middles: readonly Point[];
}
/**
 * A building, or one field of a farm. `of` is its place in the list of buildings, and `on` tells
 * which region of the place it belongs to, from the oldest.
 */
export interface Part extends Placed {
  of: number;
  on: number;
}
export type Circle = readonly [x: number, y: number, radius: number];

/** The first two huts of the first camp are those of mockup 0.1. */
const FIRST_HUTS = [
  [-34, -50],
  [26, -56],
] as const;
/** What stands in the first camp, and where its people walk and work. */
const IN_FIRST_CAMP: readonly Circle[] = [
  // Fire, seats and tents.
  ...([
    [0, 8, 27],
    [-34, -12, 15],
    [2, -30, 16],
    [36, -12, 15],
  ] as const),
  // Bushes, trees, baskets, and where people build, learn and trade.
  ...([
    [-73, 32, 22],
    [-90, 18, 13],
    [-72, -40, 13],
    [-88, -46, 24],
    [-88, -14, 15],
    [66, 10, 19],
  ] as const),
  ...([
    [-14, 60, 22],
    [40, 34, 14],
    [66, -10, 13],
  ] as const),
  // The ways from the bushes to the baskets.
  ...([
    [-52, 42, 13],
    [-36, 34, 13],
    [28, 22, 12],
  ] as const),
];
/** Kept free for the first two huts. */
const FOR_FIRST_HUTS = FIRST_HUTS.flatMap(([x, y]): Circle[] => [
  [x, y, 19],
  [x, y - 18, 10],
]);
/** Fire, tents and basket of any other camp. */
const IN_SMALL_CAMP: readonly Circle[] = [
  ...([
    [0, 4, 16],
    [4, -26, 13],
    [-24, -14, 13],
    [30, -12, 13],
    [24, 14, 7],
  ] as const),
];

/** How far from the fire a building may stand, and how close together the places are that are tried. */
const FARTHEST = 125;
const STEP = 5;
const GOLDEN = 2.39996;
/** Where workshops stand that look for a certain ground. */
const OUTSIDE = 46;
/** In a region that the place took later, buildings stand no farther than this from its middle. */
const IN_REGION = 66;
/** Once all its land is full, a place builds on around its later regions, up to here. */
const BEYOND = 100;
/** The open middle of such a region, and the lane from there to the fire. Nothing is built on them. */
const SQUARE = 13;
/** Houses go to the other bank of a river only when there is no room this much nearer. */
const OTHER_BANK = 70;
const LANE = { wide: 6, every: 9, until: 48 };
/** Beside a building the river keeps this far away, measured from its middle. */
const FROM_RIVER = 9;
const FIELD = { size: 0.46, wide: 19, high: 14, room: 10, fromRiver: 18 };
/** The fields of one farm, side by side, and the farms of one region. */
const FIELDS = [-1, 0, 1] as const;
const FARMS = [-0.5, 0.5] as const;

/** What stands in a camp besides its buildings. */
export const roomOfCamp = ({ first }: MapHome): readonly Circle[] =>
  first ? IN_FIRST_CAMP : IN_SMALL_CAMP;

/** What was worked out, by the list of buildings. A list that changed is a new one. */
const made = new WeakMap<readonly string[], { place: string; layout: Layout }>();

/**
 * Decides where everything in a place stands. It comes from the land and from the list of buildings
 * alone, and each one is placed after those before it. So the same world always looks the same, and
 * nothing moves when something new is built.
 */
export function layoutOf(home: MapHome, map: SampleMap): Layout {
  const more = (home.more ?? []).map(({ cell, after }) => `${cellToId(map.size, cell)}:${after}`);
  const place = `${cellToId(map.size, home.cell)} ${home.first} ${more.join()}`;
  let known = made.get(home.buildings);
  if (known?.place !== place) {
    known = { place, layout: plan(home, map) };
    made.set(home.buildings, known);
  }
  return known.layout;
}

function plan(home: MapHome, map: SampleMap): Layout {
  const { cell, first, buildings, more = [] } = home;
  const fire = centre(cell);
  const middles = [cell, ...more.map((region) => region.cell)].map((each): Point => {
    const { x, y } = centre(each);
    return { x: x - fire.x, y: y - fire.y };
  });
  /** The region of the place that a point lies in. What spilled over its edge belongs to the fire. */
  const on = (x: number, y: number): number => {
    const at = cellAt({ x: (x + fire.x) * HEX_UNITS, y: (y + fire.y) * HEX_UNITS });
    const k = more.findIndex(({ cell: { col, row } }) => at.col === col && at.row === row);
    return k + 1;
  };
  const land = knownLand(cell, map);
  const taken: Circle[] = [...roomOfCamp(home), ...(first ? FOR_FIRST_HUTS : [])];
  const layout: Layout = { buildings: [], fields: [], kept: [], bottom: 0, middles };
  let farms = farmland(cell, map, [cell]);
  const spots = land.spotsIn(cell, FARTHEST);
  /** The spots in each region it took later, the newest region first. */
  const later: { region: number; middle: Point; spots: Spot[]; beyond: Spot[] }[] = [];
  let huts = 0;
  /** Kinds of building that no spot is left for. Spots are never given up, so none comes back. */
  const noRoomFor = new Set<string>();
  /** Spots that were too tight, with the least room that was asked for there. They stay too tight. */
  const tight = new Map<Spot, number>();

  /** From here on the place has one more region: room for buildings, and more land for farms. */
  const takeRegion = (i: number): void => {
    const [region, middle] = [more[i], middles[i + 1]];
    if (!region || !middle) return;
    const around = land.spotsIn(region.cell, BEYOND);
    const inside = Math.ceil((IN_REGION / STEP) ** 2);
    later.unshift({
      ...{ region: i + 1, middle },
      ...{ spots: around.slice(0, inside), beyond: around.slice(inside) },
    });
    taken.push([middle.x, middle.y, SQUARE]);
    layout.kept.push([middle.x, middle.y, SQUARE]);
    const long = Math.hypot(middle.x, middle.y);
    for (let gone = LANE.every; gone < long - LANE.until; gone += LANE.every) {
      const part = 1 - gone / long;
      taken.push([middle.x * part, middle.y * part, LANE.wide]);
    }
    const own = [cell, ...more.slice(0, i + 1).map((each) => each.cell)];
    farms = [...farms, ...farmland(region.cell, map, own)].filter((farm) =>
      farm.every(({ of }) => !own.some(({ col, row }) => of.col === col && of.row === row)),
    );
    noRoomFor.clear();
  };

  const put = (
    of: number,
    look: BuildingLook,
    [x, y]: Spot,
    size: number,
    region?: number,
  ): void => {
    if (look.name)
      layout.buildings.push({ of, on: region ?? on(x, y), name: look.name, x, y, size });
    taken.push([x, y, look.room]);
    layout.kept.push([x, y, look.room + 5]);
    layout.bottom = Math.max(layout.bottom, y + 11 * size);
  };
  for (const [i, building] of buildings.entries()) {
    more.forEach(({ after }, k) => after === i && takeRegion(k));
    if (building === 'farm') {
      const farm = farms.find((each) => each.every((at) => isFieldFree(at, land, taken)));
      if (!farm) continue;
      farms.splice(farms.indexOf(farm), 1);
      for (const { x, y, turn } of farm) {
        const field = { name: 'field', x, y, size: FIELD.size, flat: true, turn } as const;
        layout.fields.push({ of: i, on: on(x, y), ...field });
        taken.push([x, y, FIELD.room]);
        layout.kept.push([x, y, FIELD.room + 7]);
      }
      continue;
    }
    const look = lookOf(building);
    const hut = first && building === 'house' ? FIRST_HUTS[huts++] : undefined;
    if (hut) {
      put(i, look, hut, 1);
      continue;
    }
    if (noRoomFor.has(building)) continue;
    const nearest = (from: readonly Spot[], middle: Point, [toX, toY]: Spot): Spot | undefined => {
      let best: Spot | undefined;
      let least = Infinity;
      for (const spot of from) {
        const [x, y] = spot;
        let away = Math.hypot(x - toX, (y - toY) * 1.15);
        if (away < least && land.isOverRiver(spot, middle)) away += OTHER_BANK;
        if (away >= least || look.room >= (tight.get(spot) ?? Infinity)) continue;
        if (!land.isOpen(spot) || !hasRoom(x, y, look.room, taken)) {
          tight.set(spot, look.room);
          continue;
        }
        best = spot;
        least = away;
      }
      return best;
    };
    const byFire = (to: Spot): Found | undefined => {
      const spot = nearest(spots, middles[0] ?? { x: 0, y: 0 }, to);
      return spot && { spot };
    };
    const inNewest = (where: 'spots' | 'beyond' = 'spots'): Found | undefined => {
      for (const { region, middle, [where]: there } of later) {
        const spot = nearest(there, middle, [middle.x, middle.y]);
        if (spot) return { spot, region };
      }
      return undefined;
    };
    // Workshops look for their ground around the fire. The rest fills the newest region first.
    const best =
      (look.towards
        ? (byFire(land.towards(look.towards)) ?? inNewest())
        : (inNewest() ?? byFire([0, 0]))) ?? inNewest('beyond');
    if (best) put(i, look, best.spot, look.size, best.region);
    else noRoomFor.add(building);
  }
  // Taken after everything that stands there. Its middle is open already.
  more.forEach(({ after }, k) => after >= buildings.length && takeRegion(k));
  return layout;
}

type Spot = readonly [x: number, y: number];
interface Found {
  spot: Spot;
  /** Left out around the fire. */
  region?: number;
}

/** Buildings are wider than deep, so rows stand closer together than neighbours. */
const hasRoom = (x: number, y: number, room: number, taken: readonly Circle[]): boolean =>
  taken.every(([tx, ty, wide]) => Math.hypot((x - tx) * 0.95, (y - ty) * 1.25) >= wide + room);

/** Places in circles around the fire, turned another way for every settlement. */
function spotsAround({ col, row }: Cell, farthest: number): Spot[] {
  const turned = luckOf(col, row, 50) * 2 * Math.PI;
  const spots: Spot[] = [];
  for (let i = 0; Math.sqrt(i) * STEP < farthest; i++) {
    const away = Math.sqrt(i) * STEP;
    const angle = turned + i * GOLDEN;
    spots.push([Math.cos(angle) * away, Math.sin(angle) * away * 0.9]);
  }
  return spots;
}

interface LandAround {
  /** The places to try around the middle of a region, seen from the fire, the nearest first. */
  spotsIn(region: Cell, farthest: number): readonly Spot[];
  /** Whether a building can stand here: on dry and level ground, and not beside the water. */
  isOpen(at: Spot): boolean;
  /** How far the nearest river is. */
  toRiver(at: Spot): number;
  /** Whether a river runs between a building and the middle of its region. */
  isOverRiver(at: Spot, middle: Point): boolean;
  /** A place at the edge of the settlement, on the side of the first of these that is near. */
  towards(grounds: readonly (Terrain | 'river')[]): Spot;
}

/** How far from a place its buildings can stand, with the land that reaches in there, in regions. */
const REACHES = 4;
/** What was found out about the land around the places that were looked at last. */
const MOST_KNOWN = 40;
const lands = new Map<string, { inputs: readonly unknown[]; land: LandAround }>();

/** Land stays as it is while a place grows, so it is measured only once. */
function knownLand(cell: Cell, map: SampleMap): LandAround {
  const inputs: unknown[] = [map.river.length > 0 ? map : undefined];
  const { cols } = map.size;
  for (let row = cell.row - REACHES; row <= cell.row + REACHES; row++) {
    for (let col = cell.col - REACHES; col <= cell.col + REACHES; col++) {
      const region = map.regions[row * cols + col];
      inputs.push(region?.terrain, region?.patches, region?.rivers);
    }
  }
  const key = `${cols} ${map.size.rows} ${cell.col} ${cell.row}`;
  const before = lands.get(key);
  lands.delete(key);
  const isSame = before?.inputs.every((each, i) => sameData(each, inputs[i])) ?? false;
  const known = before && isSame ? before : { inputs, land: landAround(cell, map) };
  lands.set(key, known);
  const [oldest] = lands.keys();
  if (lands.size > MOST_KNOWN && oldest !== undefined) lands.delete(oldest);
  return known.land;
}

function landAround(cell: Cell, map: SampleMap): LandAround {
  const groundOn = groundOf(map);
  const middle = centre(cell);
  const measure = measureRivers(riverLines(map));
  const toRiver = ([x, y]: Spot): number => measure({ x: middle.x + x, y: middle.y + y });
  const ground = ([x, y]: Spot): Terrain | undefined =>
    groundOn({ x: middle.x + x, y: middle.y + y });
  const known = new Map<Spot, boolean>();
  const over = new Map<Spot, boolean>();
  const tried = new Map<string, readonly Spot[]>();
  const ways = Array.from({ length: 24 }, (_, i): Spot => {
    const angle = (luckOf(cell.col, cell.row, 51) + i / 24) * 2 * Math.PI;
    return [Math.cos(angle), Math.sin(angle)];
  });
  return {
    toRiver,
    spotsIn(region, farthest) {
      const key = `${region.col} ${region.row} ${farthest}`;
      let spots = tried.get(key);
      if (!spots) {
        const to = centre(region);
        const [left, top] = [to.x - middle.x, to.y - middle.y];
        spots = spotsAround(region, farthest).map(([x, y]) => [x + left, y + top]);
        tried.set(key, spots);
      }
      return spots;
    },
    isOverRiver(at, { x, y }) {
      let is = over.get(at);
      if (is === undefined) {
        const steps = Math.ceil(Math.hypot(at[0] - x, at[1] - y) / FROM_RIVER);
        is = Array.from({ length: steps }, (_, i) => i / steps).some(
          (part) => toRiver([x + (at[0] - x) * part, y + (at[1] - y) * part]) < FROM_RIVER / 2 + 1,
        );
        over.set(at, is);
      }
      return is;
    },
    isOpen(at) {
      let open = known.get(at);
      if (open === undefined) {
        const [x, y] = at;
        const around: Spot[] = [at, [x - 13, y], [x + 13, y], [x, y - 12], [x, y + 11]];
        open = around.every((each) => canBuildOn(ground(each)) && toRiver(each) > FROM_RIVER);
        known.set(at, open);
      }
      return open;
    },
    towards(grounds) {
      for (const wanted of grounds) {
        for (const away of [40, 50, 60, 70, 80, 90, 100, 110, 120, 130]) {
          const way = ways.find(([x, y]) => {
            const at: Spot = [x * away, y * away];
            return wanted === 'river' ? toRiver(at) < 12 : ground(at) === wanted;
          });
          if (way) return [way[0] * OUTSIDE, way[1] * OUTSIDE];
        }
      }
      const [x, y] = ways[0] ?? [1, 0];
      return [x * OUTSIDE, y * OUTSIDE];
    },
  };
}

const canBuildOn = (ground: Terrain | undefined): boolean =>
  ground !== undefined && ground !== 'water' && ground !== 'mountain';

/** Tells the ground at a point of the map. Undefined where it is not known. */
export function groundOf(map: SampleMap): (at: Point) => Terrain | undefined {
  // A place asks for the same few regions over and over.
  const patches = new Map<SampleRegion, readonly PlacedPatch[]>();
  return (at) => {
    const cell = cellAt({ x: at.x * HEX_UNITS, y: at.y * HEX_UNITS });
    const region = isInside(map.size, cell) ? map.regions[cellToId(map.size, cell)] : undefined;
    if (!region?.terrain) return undefined;
    let placed = patches.get(region);
    if (!placed) {
      const around = regionsAround(map, cell).map((other) => other?.terrain);
      patches.set(region, (placed = placePatches(region, around)));
    }
    return groundAt(at, region.terrain, placed);
  };
}

interface FieldPlace extends Point {
  /** The region it lies in. */
  of: Cell;
  turn: number;
  ground: Terrain | undefined;
}

/**
 * Where farms can lie: on the plains next to this region, and then on any other ground there. The
 * first of the place's own regions is the one that everything is measured from.
 */
function farmland(cell: Cell, map: SampleMap, own: readonly Cell[]): FieldPlace[][] {
  const groundOn = groundOf(map);
  const middle = centre(own[0] ?? cell);
  const start = Math.floor(luckOf(cell.col, cell.row, 52) * 6);
  const around = neighbours(cell);
  const farms = [0, 1, 2, 3, 4, 5].flatMap((i) => {
    const next = around[(start + i * 5) % 6] ?? cell;
    const { x, y } = centre(next);
    const turn = luckOf(next.col, next.row, 53) * 0.5 - 0.25;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    return FARMS.map((down) =>
      FIELDS.map((along): FieldPlace => {
        const [u, v] = [along * FIELD.wide, down * FIELD.high];
        const at = { x: x + u * cos - v * sin, y: y + u * sin + v * cos };
        return { x: at.x - middle.x, y: at.y - middle.y, turn, of: next, ground: groundOn(at) };
      }),
    );
  });
  const flat = (farm: FieldPlace[]): boolean => farm.every(({ ground }) => ground === 'plains');
  const dry = farms.filter((farm) => farm.every(({ ground }) => canBuildOn(ground)));
  return [...dry.filter(flat), ...dry.filter((farm) => !flat(farm))];
}

const isFieldFree = ({ x, y }: Point, land: LandAround, taken: readonly Circle[]): boolean =>
  land.toRiver([x, y]) > FIELD.fromRiver && hasRoom(x, y, FIELD.room - 5, taken);
