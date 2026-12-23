import { fx } from '@alive/data/fx';
import type { GridSize } from '@alive/hex';
import { cellToId, idToCell, neighboursInside, oppositeEdge, move } from '@alive/hex';
import type { GameMap, Land, Rainfall, Site, Temperature, Terrain } from './land.ts';

/**
 * A small map made by hand, with some of everything a map can hold except a land across the ocean.
 * It is for tests. A real game starts on a map from `generateMap`.
 */
const PICTURE = [
  '~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~',
  '~ ~ t t f m t ~ ~ ~ ~ ~ ~ ~',
  '~ p f f h m h p ~ ~ ~ p ~ ~',
  '~ p p f h h p p p ~ p p f ~',
  '~ w p p p f o p p p p h f ~',
  '~ ~ p p w f p p p h m h p ~',
  '~ ~ p f f p p h h m h p ~ ~',
  '~ ~ ~ p p d d p h p p p ~ ~',
  '~ ~ ~ d d d p f f p f ~ ~ ~',
  '~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~',
];
const LETTERS: Readonly<Record<string, Terrain>> = {
  p: 'plains',
  f: 'forest',
  h: 'hills',
  m: 'mountain',
  d: 'desert',
  w: 'wetland',
  t: 'tundra',
  o: 'lake',
  '~': 'sea',
};

/** One for each row: cold in the north, tropical in the south. */
const TEMPERATURE: readonly Temperature[] = [
  ...(['cold', 'cold', 'mild', 'mild', 'mild'] as const),
  ...(['mild', 'warm', 'warm', 'tropical', 'tropical'] as const),
];

/** Each river from its source to the water, as a region and one of its edges. */
const RIVERS: readonly (readonly [region: number, edge: number])[][] = [
  // From the northern mountains to the delta in the west.
  [
    ...([
      [33, 1],
      [33, 2],
      [32, 1],
      [32, 2],
      [31, 1],
      [31, 2],
    ] as const),
    ...([
      [30, 1],
      [43, 0],
      [43, 1],
      [43, 2],
    ] as const),
  ],
  // From the eastern mountains to the lake.
  [
    ...([
      [80, 0],
      [67, 2],
      [66, 1],
      [66, 2],
      [65, 1],
      [65, 2],
    ] as const),
    ...([
      [64, 1],
      [64, 2],
      [63, 1],
      [63, 2],
    ] as const),
  ],
];

const SITES: Readonly<Record<number, Site>> = {
  57: 'fertileDelta',
  75: 'sacredGrove',
  80: 'mountainPass',
};

/** What lies in each kind of ground. A generated map has luck in it, and this one does not. */
const RESOURCES: Readonly<Record<Terrain, readonly string[]>> = {
  plains: ['berries', 'wild_grain'],
  forest: ['berries', 'game', 'wood'],
  hills: ['game', 'stone'],
  mountain: ['stone', 'tin_ore'],
  desert: ['sand'],
  wetland: ['clay', 'reeds'],
  tundra: [],
  lake: [],
  sea: [],
};

export function testMap(): GameMap {
  const ground = PICTURE.map((row) => row.split(' ').map((letter) => LETTERS[letter] ?? 'sea'));
  const size: GridSize = { cols: ground[0]?.length ?? 0, rows: ground.length };
  const terrains = ground.flat();
  const rivers = riverEdges(size);

  const regions = terrains.map((main, id): Land => {
    const cell = idToCell(size, id);
    const near = neighboursInside(size, cell).map((next) => terrains[cellToId(size, next)] ?? main);
    const water = main === 'sea' || main === 'lake';
    return {
      id,
      ...cell,
      mix: mixOf(main, near),
      temperature: TEMPERATURE[cell.row] ?? 'mild',
      rainfall: rainOn(main),
      rivers: rivers[id] ?? [],
      coast: !water && near.includes('sea'),
      site: SITES[id] ?? null,
      resources: [...RESOURCES[main]],
    };
  });
  return {
    ...{ size, regions, overseas: [] },
    // The first three peoples begin in the west, the east and the south.
    ...{ starts: [44, 67, 91], independents: [39, 102], unfair: false },
  };
}

/** Land takes a patch of up to two other kinds of ground that lie beside it. */
function mixOf(main: Terrain, near: readonly Terrain[]): Land['mix'] {
  if (main === 'sea' || main === 'lake') return [{ terrain: main, share: fx(1) }];
  const others = [...new Set(near)].filter((terrain) => terrain !== main && terrain !== 'sea');
  const [second, third] = others;
  if (!second) return [{ terrain: main, share: fx(1) }];
  if (!third) return [main, second].map((terrain, i) => ({ terrain, share: fx(i ? 0.2 : 0.8) }));
  return [
    { terrain: main, share: fx(0.7) },
    { terrain: second, share: fx(0.2) },
    { terrain: third, share: fx(0.1) },
  ];
}

function rainOn(terrain: Terrain): Rainfall {
  if (terrain === 'desert') return 'dry';
  return terrain === 'forest' || terrain === 'wetland' ? 'wet' : 'medium';
}

/** The river edges of every region. A river is written down on both of its banks. */
function riverEdges(size: GridSize): number[][] {
  const edges = Array.from({ length: size.cols * size.rows }, (): number[] => []);
  for (const [region, edge] of RIVERS.flat()) {
    const across = cellToId(size, move(idToCell(size, region), edge));
    edges[region]?.push(edge);
    edges[across]?.push(oppositeEdge(edge));
  }
  for (const list of edges) list.sort((a, b) => a - b);
  return edges;
}
