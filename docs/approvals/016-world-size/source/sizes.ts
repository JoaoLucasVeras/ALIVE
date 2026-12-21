/** The sizes compared in this report: land regions and civilisations, you included. */
export const SIZES = [
  { name: 'Small', land: 800, civs: 3 },
  { name: 'Medium', land: 1800, civs: 5 },
  { name: 'Large', land: 3250, civs: 7 },
  { name: 'Too large', land: 8000, civs: 16 },
];
/** The design's limits, in milliseconds. */
export const AVERAGE_LIMIT = 4;
export const WORST_LIMIT = 10;
/** At fast speed there are 20 steps a second. A slower step would hold the game back. */
export const FAST_STEP = 50;
