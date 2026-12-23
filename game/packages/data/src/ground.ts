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

/** What land can lie beside. A coast is on the sea. */
export const WATERSIDES = ['coast', 'river', 'lake'] as const;
export type Waterside = (typeof WATERSIDES)[number];
