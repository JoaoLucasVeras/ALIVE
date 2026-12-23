import type { RngStream } from '@alive/data/rng';
import { createStream, next } from '@alive/data/rng';
import { idToCell } from '@alive/hex';
import { makeClimate } from './climate.ts';
import type { Grid } from './grid.ts';
import { across, makeGrid, NONE } from './grid.ts';
import { makeGround } from './ground.ts';
import { makeHeights } from './heights.ts';
import { placeIndependents } from './independents.ts';
import type { GameMap, Land } from './land.ts';
import { isWater } from './land.ts';
import type { LyingResource } from './resources.ts';
import { placeResources } from './resources.ts';
import { makeRivers, riverEdges } from './rivers.ts';
import type { MapSettings } from './settings.ts';
import {
  FAIR_TRIES,
  LAND_PER_INDEPENDENT,
  LAND_REGIONS,
  LAND_SHAPES,
  MAP_SIZES,
  PEOPLES,
} from './settings.ts';
import { gridSize, OVERSEAS, shapeLand } from './shape-land.ts';
import { placeSites } from './sites.ts';
import { anyStarts, chooseStarts } from './starts.ts';

/** Lands that do not fit are tried again with the next luck of the same stream. */
const TRIES = 50;

/**
 * Makes a new map. The same settings, luck and design data always give the same map, on every
 * computer. A map without fair starts is thrown away and the next one is made.
 */
export function generateMap(
  settings: MapSettings,
  luck: RngStream,
  resources: readonly LyingResource[],
): GameMap {
  const { size, shape, civilisations = PEOPLES[size] } = settings;
  const { landPerIndependent = LAND_PER_INDEPENDENT } = settings;
  if (!MAP_SIZES.includes(size)) throw new RangeError(`No size "${size}"`);
  if (!LAND_SHAPES.includes(shape)) throw new RangeError(`No land "${shape}"`);
  const most = PEOPLES[size];
  if (!Number.isInteger(civilisations) || civilisations < 1 || civilisations > most) {
    throw new RangeError(`A ${size} map has 1 to ${most} peoples, not ${civilisations}`);
  }
  if (!Number.isInteger(landPerIndependent) || landPerIndependent < 1) {
    throw new RangeError(`No independent people for every ${landPerIndependent} regions`);
  }
  const land = LAND_REGIONS[size];
  const independents = Math.round(land / landPerIndependent);
  const grid = makeGrid(gridSize(settings));
  for (let left = FAIR_TRIES; ; left--) {
    const nature = makeNature(grid, settings, luck);
    // Everything below has luck of its own, so it never changes the land that comes next.
    const seed = next(luck);
    const map = settle(
      grid,
      nature,
      { land, civilisations, independents },
      resources,
      seed,
      left <= 1,
    );
    if (map) return map;
  }
}

type Nature = Pick<GameMap, 'regions' | 'overseas'>;

/** The land itself, with its climate, ground and rivers. */
function makeNature(grid: Grid, settings: MapSettings, luck: RngStream): Nature {
  let shape = shapeLand(grid, settings, luck);
  for (let i = 1; !shape && i < TRIES; i++) shape = shapeLand(grid, settings, luck);
  if (!shape) throw new Error(`The land did not fit in ${TRIES} tries`);
  const { lands, lake } = shape;

  const heights = makeHeights(grid, shape, luck);
  const rivers = riverEdges(grid, makeRivers(grid, shape, heights, luck));
  const climate = makeClimate(grid, shape, heights, luck);
  const ground = makeGround(grid, shape, heights, climate, rivers, luck);

  const isSea = (id: number): boolean => id !== NONE && lands[id] === NONE && lake[id] === 0;
  const regions = ground.map((mix, id): Land => {
    const { temperature, rainfall } = climate[id] ?? { temperature: 'mild', rainfall: 'medium' };
    return {
      id,
      ...idToCell(grid.size, id),
      mix,
      temperature,
      rainfall,
      rivers: rivers[id] ?? [],
      coast: lands[id] !== NONE && [0, 1, 2, 3, 4, 5].some((side) => isSea(across(grid, id, side))),
      site: null,
      resources: [],
    };
  });
  return { regions, overseas: [...lands.keys()].filter((id) => lands[id] === OVERSEAS) };
}

/** What lies in the land, and who begins where. Gives nothing if there are no fair starts. */
function settle(
  grid: Grid,
  { regions, overseas }: Nature,
  wanted: { land: number; civilisations: number; independents: number },
  resources: readonly LyingResource[],
  seed: number,
  lastTry: boolean,
): GameMap | undefined {
  const { land, civilisations } = wanted;
  const far = new Set(overseas);
  const home = regions.filter((row) => !isWater(row) && !far.has(row.id)).map(({ id }) => id);
  const lying = placeResources(grid, regions, (id) => far.has(id), resources, seed);

  const luck = createStream(seed, 'starts');
  const fair = chooseStarts(grid, regions, lying, home, civilisations, luck);
  if (!fair && !lastTry) return undefined;
  const starts = fair ?? anyStarts(grid, regions, home, civilisations, luck);

  placeSites(grid, regions, home, land, starts, createStream(seed, 'sites'));
  const luckOfPeoples = createStream(seed, 'independents');
  const independents = placeIndependents(
    grid,
    regions,
    lying,
    home,
    wanted.independents,
    starts,
    luckOfPeoples,
  );
  return { size: grid.size, regions, overseas, starts, independents, unfair: !fair };
}
