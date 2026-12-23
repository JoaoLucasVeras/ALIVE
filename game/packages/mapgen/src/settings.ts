/** The four sizes of a world, by its land regions (report 016). */
export const MAP_SIZES = ['small', 'medium', 'large', 'huge'] as const;
export type MapSize = (typeof MAP_SIZES)[number];

/** How the land lies. */
export const LAND_SHAPES = ['continent', 'continents', 'islands'] as const;
export type LandShape = (typeof LAND_SHAPES)[number];

export interface MapSettings {
  size: MapSize;
  shape: LandShape;
  /** How many peoples play, rivals included. The usual number for the size when left out. */
  civilisations?: number;
  /** One independent people for this many regions of land. `LAND_PER_INDEPENDENT` when left out. */
  landPerIndependent?: number;
}

/** What a quick start uses. */
export const USUAL_MAP: Readonly<MapSettings> = { size: 'medium', shape: 'continent' };

/** Every map has exactly this many land regions, the land across the ocean included. */
export const LAND_REGIONS: Readonly<Record<MapSize, number>> = {
  small: 800,
  medium: 1800,
  large: 3250,
  huge: 8000,
};

/** Of all land, the part that lies across the ocean. */
export const OVERSEAS_PERCENT = 5;

/** Regions of open sea between the land across the ocean and all other land, at least. */
export const OCEAN_WIDTH = 6;

/** Regions of sea between two continents or two islands, at least. */
export const SEA_BETWEEN: Readonly<Record<LandShape, number>> = {
  continent: 0,
  continents: 3,
  islands: 2,
};

/** Of the whole map, the part that is land. The rest is sea and lakes. */
export const LAND_PERCENT: Readonly<Record<LandShape, number>> = {
  continent: 42,
  continents: 40,
  islands: 36,
};

/** Rivers for every 1,000 regions of land. The plan asks for at least 20. */
export const RIVERS_PER_1000 = 25;

/** One lake for about this many regions of land. */
export const LAND_PER_LAKE = 220;

/** The usual number of peoples, you and your rivals (report 016). A map takes no more than these. */
export const PEOPLES: Readonly<Record<MapSize, number>> = {
  small: 3,
  medium: 5,
  large: 7,
  huge: 16,
};

/** What each people needs close by at the start: one resource of every list. */
export const START_NEEDS: readonly (readonly string[])[] = [
  ['wood'],
  ['stone'],
  ['clay'],
  // Agriculture is learned from wild grain. The other food makes the first meals varied.
  ['wild_grain'],
  ['berries', 'game'],
];
/** How close, in steps on foot. */
export const START_NEAR = 2;

/** The nearest tin is this many steps on foot, or one more. The first distance that works is used. */
export const TIN_STEPS: readonly number[] = [6, 7, 5, 8, 4];

/** A start has at least this many regions of land within this many steps on foot. */
export const START_ROOM = { regions: 60, steps: 6 } as const;

/** Two starts are at least this many steps apart. */
export const STARTS_APART = 10;
/**
 * The land nearest to each start, in percent of an equal share. The first starts where everybody has
 * `enough` are used. Otherwise the most even ones, if nobody has less than the `least`.
 */
export const START_LAND_PERCENT = { enough: 70, least: 40 } as const;

/** Maps tried until one has fair starts. */
export const FAIR_TRIES = 20;

/** One small independent people for this many regions of land. Lucas is trying 50 (2026-12-22). */
export const LAND_PER_INDEPENDENT = 50;
/** Least steps from an independent people to a start, and to another independent people. */
export const INDEPENDENT_FROM_START = 5;
export const INDEPENDENTS_APART = 4;

/** One special site of each kind for this many regions of land, where the land has a place for it. */
export const LAND_PER_SITE = 300;
/** Least steps from a special site to a start, and to another site. */
export const SITE_FROM_START = 4;
export const SITES_APART = 5;
