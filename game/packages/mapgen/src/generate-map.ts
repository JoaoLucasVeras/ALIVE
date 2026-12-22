import type { RngStream } from '@alive/data/rng';
import { idToCell } from '@alive/hex';
import { makeClimate } from './climate.ts';
import { across, makeGrid, NONE } from './grid.ts';
import { makeGround } from './ground.ts';
import { makeHeights } from './heights.ts';
import type { GameMap, Land } from './land.ts';
import { makeRivers, riverEdges } from './rivers.ts';
import type { MapSettings } from './settings.ts';
import { LAND_SHAPES, MAP_SIZES } from './settings.ts';
import { gridSize, OVERSEAS, shapeLand } from './shape-land.ts';

/** Lands that do not fit are tried again with the next luck of the same stream. */
const TRIES = 50;

/**
 * Makes a new map. The same settings and the same luck always give the same map, on every
 * computer. Special sites come later, with the resources.
 */
export function generateMap(settings: MapSettings, luck: RngStream): GameMap {
  if (!MAP_SIZES.includes(settings.size)) throw new RangeError(`No size "${settings.size}"`);
  if (!LAND_SHAPES.includes(settings.shape)) throw new RangeError(`No land "${settings.shape}"`);
  const grid = makeGrid(gridSize(settings));

  let shape = shapeLand(grid, settings, luck);
  for (let i = 1; !shape && i < TRIES; i++) shape = shapeLand(grid, settings, luck);
  if (!shape) throw new Error(`The land did not fit in ${TRIES} tries`);
  const { lands } = shape;

  const heights = makeHeights(grid, shape, luck);
  const rivers = riverEdges(grid, makeRivers(grid, shape, heights, luck));
  const climate = makeClimate(grid, shape, heights, luck);
  const ground = makeGround(grid, shape, heights, climate, rivers, luck);

  const isSea = (id: number): boolean => id !== NONE && lands[id] === NONE && shape.lake[id] === 0;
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
    };
  });
  const overseas = [...lands.keys()].filter((id) => lands[id] === OVERSEAS);
  return { size: grid.size, regions, overseas };
}
