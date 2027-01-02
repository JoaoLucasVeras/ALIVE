import type { Cell, Point } from '@alive/hex';
import { cellAt, cellToId, isInside, neighbours } from '@alive/hex';
import type { BuildingLook } from './building-looks.ts';
import { lookOf } from './building-looks.ts';
import { regionsAround } from './changes.ts';
import type { Placed } from './dress.ts';
import { luckOf } from './dress.ts';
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
}
/** A building, or one field of a farm. `of` is its place in the list of buildings. */
export interface Part extends Placed {
  of: number;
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
/** Beside a building the river keeps this far away, measured from its middle. */
const FROM_RIVER = 9;
const FIELD = { size: 0.46, wide: 19, high: 14, room: 10, fromRiver: 18 };
/** The fields of one farm, side by side, and the farms of one region. */
const FIELDS = [-1, 0, 1] as const;
const FARMS = [-0.5, 0.5] as const;

/** What stands in a camp besides its buildings. */
export const roomOfCamp = ({ first }: MapHome): readonly Circle[] =>
  first ? IN_FIRST_CAMP : IN_SMALL_CAMP;

const NOTHING: Layout = { buildings: [], fields: [], kept: [], bottom: 0 };

/** What was worked out, by the list of buildings. A list that changed is a new one. */
const made = new WeakMap<readonly string[], { place: string; layout: Layout }>();

/**
 * Decides where everything in a place stands. It comes from the land and from the list of buildings
 * alone, and each one is placed after those before it. So the same world always looks the same, and
 * nothing moves when something new is built.
 */
export function layoutOf(home: MapHome, map: SampleMap): Layout {
  if (home.buildings.length === 0) return NOTHING;
  const place = `${cellToId(map.size, home.cell)} ${home.first}`;
  let known = made.get(home.buildings);
  if (known?.place !== place) {
    known = { place, layout: plan(home, map) };
    made.set(home.buildings, known);
  }
  return known.layout;
}

function plan(home: MapHome, map: SampleMap): Layout {
  const { cell, first, buildings } = home;
  const land = landAround(cell, map);
  const taken: Circle[] = [...roomOfCamp(home), ...(first ? FOR_FIRST_HUTS : [])];
  const layout: Layout = { buildings: [], fields: [], kept: [], bottom: 0 };
  const farms = farmland(cell, map);
  const spots = spotsAround(cell);
  let huts = 0;
  /** Kinds of building that no spot is left for. Spots are never given up, so none comes back. */
  const noRoomFor = new Set<string>();

  const put = (of: number, look: BuildingLook, [x, y]: Spot, size: number): void => {
    if (look.name) layout.buildings.push({ of, name: look.name, x, y, size });
    taken.push([x, y, look.room]);
    layout.kept.push([x, y, look.room + 5]);
    layout.bottom = Math.max(layout.bottom, y + 11 * size);
  };
  for (const [i, building] of buildings.entries()) {
    if (building === 'farm') {
      const farm = farms.find((each) => each.every((at) => isFieldFree(at, land, taken)));
      if (!farm) continue;
      farms.splice(farms.indexOf(farm), 1);
      for (const { x, y, turn } of farm) {
        layout.fields.push({ of: i, name: 'field', x, y, size: FIELD.size, flat: true, turn });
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
    const [toX, toY] = look.towards ? land.towards(look.towards) : [0, 0];
    let best: Spot | undefined;
    let least = Infinity;
    for (const spot of spots) {
      const [x, y] = spot;
      const away = Math.hypot(x - toX, (y - toY) * 1.15);
      if (away >= least || !hasRoom(x, y, look.room, taken) || !land.isOpen(spot)) continue;
      best = spot;
      least = away;
    }
    if (best) put(i, look, best, look.size);
    else noRoomFor.add(building);
  }
  return layout;
}

type Spot = readonly [x: number, y: number];

/** Buildings are wider than deep, so rows stand closer together than neighbours. */
const hasRoom = (x: number, y: number, room: number, taken: readonly Circle[]): boolean =>
  taken.every(([tx, ty, wide]) => Math.hypot((x - tx) * 0.95, (y - ty) * 1.25) >= wide + room);

/** Places in circles around the fire, turned another way for every settlement. */
function spotsAround({ col, row }: Cell): Spot[] {
  const turned = luckOf(col, row, 50) * 2 * Math.PI;
  const spots: Spot[] = [];
  for (let i = 0; Math.sqrt(i) * STEP < FARTHEST; i++) {
    const away = Math.sqrt(i) * STEP;
    const angle = turned + i * GOLDEN;
    spots.push([Math.cos(angle) * away, Math.sin(angle) * away * 0.9]);
  }
  return spots;
}

interface LandAround {
  /** Whether a building can stand here: on dry and level ground, and not beside the water. */
  isOpen(at: Spot): boolean;
  /** How far the nearest river is. */
  toRiver(at: Spot): number;
  /** A place at the edge of the settlement, on the side of the first of these that is near. */
  towards(grounds: readonly (Terrain | 'river')[]): Spot;
}

function landAround(cell: Cell, map: SampleMap): LandAround {
  const groundOn = groundOf(map);
  const middle = centre(cell);
  const measure = measureRivers(riverLines(map));
  const toRiver = ([x, y]: Spot): number => measure({ x: middle.x + x, y: middle.y + y });
  const ground = ([x, y]: Spot): Terrain | undefined =>
    groundOn({ x: middle.x + x, y: middle.y + y });
  const known = new Map<Spot, boolean>();
  const ways = Array.from({ length: 24 }, (_, i): Spot => {
    const angle = (luckOf(cell.col, cell.row, 51) + i / 24) * 2 * Math.PI;
    return [Math.cos(angle), Math.sin(angle)];
  });
  return {
    toRiver,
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
  turn: number;
  ground: Terrain | undefined;
}

/** Where farms can lie: on the plains next door, and then on any other ground there. */
function farmland(cell: Cell, map: SampleMap): FieldPlace[][] {
  const groundOn = groundOf(map);
  const middle = centre(cell);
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
        return { x: at.x - middle.x, y: at.y - middle.y, turn, ground: groundOn(at) };
      }),
    );
  });
  const flat = (farm: FieldPlace[]): boolean => farm.every(({ ground }) => ground === 'plains');
  const dry = farms.filter((farm) => farm.every(({ ground }) => canBuildOn(ground)));
  return [...dry.filter(flat), ...dry.filter((farm) => !flat(farm))];
}

const isFieldFree = ({ x, y }: Point, land: LandAround, taken: readonly Circle[]): boolean =>
  land.toRiver([x, y]) > FIELD.fromRiver && hasRoom(x, y, FIELD.room - 5, taken);
