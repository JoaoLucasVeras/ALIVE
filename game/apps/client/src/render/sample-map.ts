import type { Cell, GridSize } from '@alive/hex';
import { idToCell, neighbours, sameCell } from '@alive/hex';

/**
 * The mockup's map, as a stand-in until the map generator (B05) and the real world state exist.
 * Nothing here is a game rule, and this file goes away with them.
 */
export type Terrain = 'plains' | 'forest' | 'hills' | 'mountain' | 'water' | 'wetland';

export interface SampleRegion {
  cell: Cell;
  terrain: Terrain;
}

export interface SampleSettlement {
  cell: Cell;
  house: 'hut' | 'villageHouse' | 'townHouse';
  houses: number;
}

export interface SampleMap {
  size: GridSize;
  regions: SampleRegion[];
  settlements: SampleSettlement[];
  /** Cells the river and the roads pass through. */
  river: Cell[];
  roads: Cell[][];
  fields: Cell[];
}

const COLS = 18;
const ROWS = 12;
const set = (text: string): ReadonlySet<string> => new Set(text.split(' '));
const MOUNTAINS = set('9,0 10,0 10,1 11,1 9,1 12,2 15,3 16,4');
const HILLS = set('8,1 11,2 7,2 12,3 8,0 13,2 14,4 16,5 9,3 10,3');
const FORESTS = set('5,2 6,2 4,3 5,3 3,4 13,6 14,7 12,8 13,8');

/** The mockup's small random number generator, so the forests land in the same places. */
export function cosmeticRandom(seed: number): () => number {
  let state = seed % 2147483647;
  if (state <= 0) state += 2147483646;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

function terrainAt(col: number, row: number): Terrain {
  const key = `${col},${row}`;
  if (FORESTS.has(key)) return 'forest';
  if (col === 0 || (row >= 9 && col <= 3) || (row === 8 && col <= 1)) return 'water';
  if ((col >= 16 && row <= 1) || (row === 11 && col <= 6)) return 'water';
  if (MOUNTAINS.has(key)) return 'mountain';
  if (HILLS.has(key)) return 'hills';
  const chance = cosmeticRandom(col * 131 + row * 977 + 7)();
  if (Math.sin(col * 0.9) + Math.cos(row * 1.3) + chance > 1.35) return 'forest';
  if (col >= 13 && row <= 1) return 'forest';
  return key === '3,7' || key === '4,8' ? 'wetland' : 'plains';
}

const cells = (...pairs: [number, number][]): Cell[] => pairs.map(([col, row]) => ({ col, row }));

const SETTLEMENTS: SampleSettlement[] = [
  { cell: { col: 5, row: 6 }, house: 'townHouse', houses: 18 },
  { cell: { col: 4, row: 4 }, house: 'villageHouse', houses: 10 },
  { cell: { col: 7, row: 3 }, house: 'hut', houses: 4 },
  { cell: { col: 12, row: 6 }, house: 'townHouse', houses: 18 },
  { cell: { col: 11, row: 9 }, house: 'villageHouse', houses: 10 },
  { cell: { col: 16, row: 9 }, house: 'villageHouse', houses: 10 },
];

/** The mockup's map. A larger size repeats its land, for speed tests. */
export function sampleMap(size: GridSize = { cols: COLS, rows: ROWS }): SampleMap {
  const regions = Array.from({ length: size.cols * size.rows }, (_, id) => {
    const cell = idToCell(size, id);
    return { cell, terrain: terrainAt(cell.col % COLS, cell.row % ROWS) };
  });
  const terrain = new Map(regions.map((r) => [`${r.cell.col},${r.cell.row}`, r.terrain]));
  const river = cells([10, 1], [9, 2], [8, 3], [7, 4], [6, 5], [5, 7], [4, 8], [3, 9]);
  const fields = SETTLEMENTS.filter(({ house }) => house !== 'hut').flatMap(({ cell }) =>
    neighbours(cell).filter(
      (next, edge) =>
        (edge % 2 === 0 || edge === 3) &&
        terrain.get(`${next.col},${next.row}`) === 'plains' &&
        !river.some((wet) => sameCell(wet, next)) &&
        !(next.col === 6 && next.row === 6), // the river runs between this one's neighbours
    ),
  );
  return {
    size,
    regions,
    settlements: SETTLEMENTS,
    fields,
    river,
    roads: [
      cells([5, 6], [4, 5], [4, 4]),
      cells([4, 4], [5, 3], [6, 3], [7, 3]),
      cells([5, 6], [6, 6], [7, 6], [8, 6], [9, 6], [10, 6], [11, 6], [12, 6]),
      cells([12, 6], [12, 7], [11, 8], [11, 9]),
    ],
  };
}
