import type { Cell, GridSize, Point } from '@alive/hex';
import { distance, idToCell } from '@alive/hex';
import type { Hardship, Tier, Workers } from '@alive/sim';
import type { Climate } from './season-colours.ts';

/**
 * What the map draws, and the mockup's two maps, for comparing with it. The real world comes from
 * `known-map.ts`. Nothing here is a game rule.
 */
export type Terrain =
  'plains' | 'forest' | 'hills' | 'mountain' | 'water' | 'wetland' | 'desert' | 'tundra';

export interface SampleRegion {
  cell: Cell;
  /** Left out when it is not known. Then it is hidden, and only fog is drawn. */
  terrain?: Terrain;
  /** Which civilisation holds it, if any. */
  owner: number | 'contested' | undefined;
  /** Smaller patches of other ground, each with its share of the region, from 0 to 1. */
  patches?: { terrain: Terrain; share: number }[];
  /** Edges that a river runs along, from 0 (east) clockwise. */
  rivers?: number[];
  /** Mild when left out. Where it is cold, trees have snow on them all year. */
  climate?: Climate;
  /** How much of its forest is left, from 0 to 1. Left out where nobody sees it today. */
  wood?: number;
  /** A drought or flood that shows here. Left out on most land. */
  hard?: Hardship;
  fog: 'clear' | 'dimmed' | 'hidden';
}

/** A settlement as the map shows it. */
export interface MapHome {
  id: number;
  name: string;
  civ: number;
  tier: Tier;
  /** Whole people. */
  people: number;
  /** How many of them are on the way somewhere, so not seen at home. Left out when nobody is. */
  away?: number;
  /** Its centre, and how many regions it covers. */
  cell: Cell;
  regions: number;
  /** The regions it took after its first one, oldest first. Left out when there are none. */
  more?: readonly MoreLand[];
  /** In how many of them, the newest, nobody lives since people were lost. Left out when in none. */
  empty?: number;
  /** The first home of its people, which is always shown. */
  first: boolean;
  /** What stands there or is going up, in the order it was begun. Ids from the design data. */
  buildings: readonly string[];
  /** Those that are going up. Left out when there are none. */
  underway?: readonly Underway[];
  /** Who does what today. Nobody works when it is left out or empty. */
  jobs?: readonly Workers[];
}
export interface MoreLand {
  cell: Cell;
  /** How many buildings were begun before the place took it. Those keep their places. */
  after: number;
}
export interface Underway {
  /** Its place in the list of buildings. */
  at: number;
  /** How much of the work is done, from 0 to 1. */
  done: number;
}

/** Somebody who explores, or people who look for a new home, on the way from one region to the next. */
export interface MapScout {
  id: number;
  /** How many they are, when it is more than one. */
  people?: number;
  /** The id of their home. */
  home: number;
  from: Cell;
  to: Cell;
  /** When they set off from there, and when they arrive, in days since the game began. */
  left: number;
  arrives: number;
}

/** A road between two regions that touch, or one that is being laid there. */
export interface RoadLink {
  id: number;
  /** The region with the lower id first. */
  from: Cell;
  to: Cell;
  /** How much of the work is done, from 0 to 1. Left out when the road is finished. */
  done?: number;
  /** How much of it is paved, from 0 to 1. Left out for a dirt road. */
  paved?: number;
}

/** A place of the mockup's mid game, which is only a picture. */
export interface SampleSettlement {
  name: string;
  civ: number;
  cell: Cell;
  tier: 'Camp' | 'Village' | 'Town';
  people: number;
  houses: number;
  /** A second region the town has grown into. */
  span?: Cell;
  capital?: boolean;
}

type View = Point & { zoom: number };

/** Every map the game can draw. The name is from when there were only the mockup's two. */
export interface SampleMap {
  size: GridSize;
  /** Where the view starts, and how close. */
  start: View;
  /** The same for a phone, if it differs. */
  phoneStart?: View;
  regions: SampleRegion[];
  /**
   * Every people is still a band. It has no border yet: only the land it stands on is marked, and
   * as lightly from far away as from near.
   */
  bands?: boolean;
  /** The settlements, the first home first. */
  homes: readonly MapHome[];
  /** Who explores, sorted by id. */
  scouts?: readonly MapScout[];
  /** The mockup's own villages and towns. */
  settlements: SampleSettlement[];
  /** A light band along the coast, seen from far away. From mockup 0.2, as 0.1 has none. */
  coastlines?: boolean;
  /** Cells the river and the roads pass through. A generated map has `rivers` in its regions. */
  river: Cell[];
  roads: Cell[][];
  /** The roads of a real world, sorted by id. */
  roadLinks?: readonly RoadLink[];
  /** Goods go by cart, as its people know the wheel. */
  wheel?: boolean;
  tin?: Cell;
  /** Where the influence meter is shown. */
  meter?: Cell;
  /** Where the people of the opening will make their camp. Nothing but grass grows there. */
  campToCome?: Cell;
  /** Where flood water stands now. Left out while there is none. */
  flooded?: (at: Point) => boolean;
  /** Where smoke from an unknown camp rises out of the fog. */
  smoke?: Cell;
  /** Names of places, which may lie between cells. */
  places: { name: string; col: number; row: number }[];
}

const COLS = 18;
const ROWS = 12;
export const cellKey = ({ col, row }: Cell): string => `${col},${row}`;
const set = (text: string): ReadonlySet<string> => new Set(text.split(' '));
const MOUNTAINS = set('9,0 10,0 10,1 11,1 9,1 12,2 15,3 16,4');
const HILLS = set('8,1 11,2 7,2 12,3 8,0 13,2 14,4 16,5 9,3 10,3');
const FORESTS = set('5,2 6,2 4,3 5,3 3,4 13,6 14,7 12,8 13,8');
const CONTESTED = set('8,5 8,6 9,6 8,7 9,7');

/** The mockup's small random number generator, so everything lands in the same places. */
export function cosmeticRandom(seed: number): () => number {
  let state = seed % 2147483647;
  if (state <= 0) state += 2147483646;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

function terrainAt(col: number, row: number): Terrain {
  const key = cellKey({ col, row });
  if (FORESTS.has(key)) return 'forest';
  if (HILLS.has(key)) return 'hills';
  if (col === 0 || (row >= 9 && col <= 3) || (row === 8 && col <= 1)) return 'water';
  if ((col >= 16 && row <= 1) || (row === 11 && col <= 6)) return 'water';
  if (MOUNTAINS.has(key)) return 'mountain';
  const chance = cosmeticRandom(col * 131 + row * 977 + 7)();
  if (Math.sin(col * 0.9) + Math.cos(row * 1.3) + chance > 1.35) return 'forest';
  if (col >= 13 && row <= 1) return 'forest';
  return key === '3,7' || key === '4,8' ? 'wetland' : 'plains';
}

const cells = (...pairs: [number, number][]): Cell[] => pairs.map(([col, row]) => ({ col, row }));

const town = { tier: 'Town', houses: 18 } as const;
const village = { tier: 'Village', houses: 10 } as const;
const SETTLEMENTS: SampleSettlement[] = [
  {
    ...town,
    name: 'Riverbend',
    civ: 0,
    cell: { col: 5, row: 6 },
    people: 162,
    span: { col: 6, row: 6 },
    capital: true,
  },
  { ...village, name: 'Oakridge', civ: 0, cell: { col: 4, row: 4 }, people: 58 },
  { name: 'Stonegate', civ: 0, cell: { col: 7, row: 3 }, tier: 'Camp', people: 14, houses: 4 },
  { ...town, name: 'Korr Hold', civ: 1, cell: { col: 12, row: 6 }, people: 171 },
  { ...village, name: 'Embervale', civ: 1, cell: { col: 11, row: 9 }, people: 63 },
  { ...village, name: 'Sunhold', civ: 2, cell: { col: 16, row: 9 }, people: 70 },
];
const REACH = { Camp: 0, Village: 1, Town: 2 };

function ownerOf(cell: Cell, terrain: Terrain): SampleRegion['owner'] {
  if (CONTESTED.has(cellKey(cell))) return 'contested';
  if (cellKey(cell) === '6,6') return 0;
  if (terrain === 'water') return undefined;
  const claims = new Set(
    SETTLEMENTS.filter((s) => distance(cell, s.cell) <= REACH[s.tier]).map((s) => s.civ),
  );
  return claims.size > 1 ? 'contested' : [...claims][0];
}

const RIVER = cells([10, 1], [9, 2], [8, 3], [7, 4], [6, 5], [5, 7], [4, 8], [3, 9], [2, 10]);
const HOME = { col: 5, row: 6 };

/** The Stone era camp the mockup starts with, once both huts are built. */
export function campMap(): SampleMap {
  const size = { cols: COLS, rows: ROWS };
  return {
    size,
    start: { x: 515, y: 534, zoom: 1.45 },
    phoneStart: { x: 485, y: 544, zoom: 1.2 },
    regions: Array.from({ length: COLS * ROWS }, (_, id): SampleRegion => {
      const cell = idToCell(size, id);
      const away = distance(cell, HOME);
      return {
        cell,
        terrain: terrainAt(cell.col, cell.row),
        owner: away === 0 ? 0 : undefined,
        fog: away > 4 ? 'hidden' : away === 4 ? 'dimmed' : 'clear',
      };
    }),
    bands: true,
    homes: [
      {
        id: 0,
        name: 'Ashvale',
        civ: 0,
        tier: 'camp',
        people: 10,
        cell: HOME,
        regions: 1,
        first: true,
        buildings: [],
      },
    ],
    settlements: [],
    river: RIVER,
    roads: [],
    smoke: { col: 12, row: 6 },
    places: [
      { name: 'Woods', col: 4.5, row: 3 },
      { name: 'River', col: 6.35, row: 4.6 },
      { name: 'Marsh', col: 3, row: 7 },
      { name: 'Lake', col: 2.6, row: 8.9 },
    ],
  };
}

/** The same land without anybody on it, and without fog. The opening walks through it. */
export function openingMap(): SampleMap {
  const { size, start, regions, river } = campMap();
  return {
    size,
    start,
    regions: regions.map((region) => ({ ...region, owner: undefined, fog: 'clear' })),
    homes: [],
    settlements: [],
    campToCome: HOME,
    river,
    roads: [],
    places: [],
  };
}

/** The land of the mockup's mid game. A larger size repeats it, for speed tests. */
export function townsMap(size: GridSize = { cols: COLS, rows: ROWS }): SampleMap {
  const land = Array.from({ length: size.cols * size.rows }, (_, id) => {
    const cell = idToCell(size, id);
    const terrain = terrainAt(cell.col % COLS, cell.row % ROWS);
    return { cell, terrain, owner: ownerOf(cell, terrain) };
  });
  const ours = land.filter(({ owner }) => owner === 0);
  const regions = land.map((region): SampleRegion => {
    const away = Math.min(...ours.map(({ cell }) => distance(cell, region.cell)));
    return { ...region, fog: away >= 5 ? 'hidden' : away === 4 ? 'dimmed' : 'clear' };
  });
  return {
    size,
    start: { x: 727, y: 504, zoom: 0.9 },
    regions,
    places: [],
    homes: [],
    settlements: SETTLEMENTS,
    river: RIVER,
    roads: [
      cells([5, 6], [4, 5], [4, 4]),
      cells([4, 4], [5, 3], [6, 3], [7, 3]),
      cells([5, 6], [6, 6], [7, 6], [8, 6], [9, 6], [10, 6], [11, 6], [12, 6]),
      cells([12, 6], [12, 7], [11, 8], [11, 9]),
    ],
    tin: { col: 9, row: 3 },
    meter: { col: 8, row: 6 },
  };
}
