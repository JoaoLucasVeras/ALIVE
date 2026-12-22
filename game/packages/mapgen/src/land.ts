import type { Fx } from '@alive/data/fx';
import type { Cell, GridSize } from '@alive/hex';

/** Every kind of ground. The last two are water: a region of either cannot be lived on. */
export const TERRAINS = [
  'plains',
  'forest',
  'hills',
  'mountain',
  'desert',
  'wetland',
  'tundra',
  'lake',
  'sea',
] as const;
export type Terrain = (typeof TERRAINS)[number];

/** From the poles to the middle of the world. */
export const TEMPERATURES = ['cold', 'mild', 'warm', 'tropical'] as const;
export type Temperature = (typeof TEMPERATURES)[number];

export const RAINFALLS = ['dry', 'medium', 'wet'] as const;
export type Rainfall = (typeof RAINFALLS)[number];

/** Rare places. What each one gives is not designed yet. */
export const SITES = ['fertileDelta', 'mountainPass', 'sacredGrove'] as const;
export type Site = (typeof SITES)[number];

export interface TerrainShare {
  terrain: Terrain;
  /** Its part of the region. All parts of a region add up to 1. */
  share: Fx;
}

/** What nature made of one region. Its id is its place on the map, read row by row. */
export interface Land extends Cell {
  id: number;
  /** The main terrain first, then smaller patches. */
  mix: TerrainShare[];
  temperature: Temperature;
  rainfall: Rainfall;
  /** Edges a river runs along, from 0 (east) clockwise. The region across lists the same river. */
  rivers: number[];
  /** Land that touches the sea. A lake shore is not a coast. */
  coast: boolean;
  site: Site | null;
}

/** A whole map, generated or made by hand. Regions are in id order, with none missing. */
export interface GameMap {
  size: GridSize;
  regions: Land[];
  /**
   * The regions of the land across the ocean, in order. Nobody starts or lives there, and crops from
   * overseas grow only there. Empty on a hand-made map without one.
   */
  overseas: number[];
}

export function mainTerrain({ mix }: Pick<Land, 'mix'>): Terrain {
  const [main] = mix;
  if (!main) throw new RangeError('A region needs at least one terrain');
  return main.terrain;
}

export function isWater(land: Pick<Land, 'mix'>): boolean {
  const terrain = mainTerrain(land);
  return terrain === 'sea' || terrain === 'lake';
}
