/** The four sizes of a world, by its land regions (report 016). */
export const MAP_SIZES = ['small', 'medium', 'large', 'huge'] as const;
export type MapSize = (typeof MAP_SIZES)[number];

/** How the land lies. */
export const LAND_SHAPES = ['continent', 'continents', 'islands'] as const;
export type LandShape = (typeof LAND_SHAPES)[number];

export interface MapSettings {
  size: MapSize;
  shape: LandShape;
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
