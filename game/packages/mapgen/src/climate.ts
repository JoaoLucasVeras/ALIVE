import type { RngStream } from '@alive/data/rng';
import type { Grid } from './grid.ts';
import { NONE, stepsFrom } from './grid.ts';
import type { Heights } from './heights.ts';
import { MOUNTAINS } from './heights.ts';
import type { Rainfall, Temperature } from './land.ts';
import { noise } from './noise.ts';
import type { Shape } from './shape-land.ts';
import { OVERSEAS } from './shape-land.ts';

export interface Climate {
  temperature: Temperature;
  rainfall: Rainfall;
}

/** How far down the map each belt ends, in thousandths. The south is nearest the equator. */
const BELTS: readonly (readonly [Temperature, number])[] = [
  ['cold', 220],
  ['mild', 540],
  ['warm', 800],
];
/** How much a belt's edge wanders, and how much further north a mountain seems to lie. */
const WANDER = 4;
const MOUNTAIN_COLD = 130;

/** Of all land, in thousandths: the driest part is dry, and the wettest part is wet. */
const DRY = 240;
const WET = 300;
/** Rain by belt: dry in the warm belt, as in the world's deserts, and heavy in the tropics. */
const RAIN: Readonly<Record<Temperature, number>> = { cold: 0, mild: 20, warm: -70, tropical: 90 };

/** The climate of every land region. Water takes the climate of its place too. */
export function makeClimate(
  grid: Grid,
  { lands }: Shape,
  { rank }: Heights,
  luck: RngStream,
): Climate[] {
  const { size, count } = grid;
  const wander = noise(grid, luck, 12);
  const clouds = noise(grid, luck, 9);
  const fromSea = stepsFrom(grid, (id) => lands[id] === NONE, 5);

  const temperatures = Array.from({ length: count }, (_, id): Temperature => {
    const isLand = lands[id] !== NONE;
    const south =
      Math.trunc((Math.trunc(id / size.cols) * 1000) / (size.rows - 1)) +
      Math.trunc(((wander[id] ?? 0) - 500) / WANDER) -
      (isLand && (rank[id] ?? 0) < MOUNTAINS ? MOUNTAIN_COLD : 0);
    const belt = BELTS.find(([, end]) => south < end)?.[0] ?? 'tropical';
    // The land across the ocean is warm everywhere, so what grows there can grow in all of it.
    return lands[id] === OVERSEAS && belt !== 'tropical' ? 'warm' : belt;
  });

  const rain = Int32Array.from({ length: count }, (_, id) => {
    const belt = RAIN[temperatures[id] ?? 'mild'];
    return (clouds[id] ?? 0) + belt + (5 - (fromSea[id] ?? 0)) * 18;
  });
  const land = [...rain.keys()].filter((id) => lands[id] !== NONE);
  const sorted = Int32Array.from(land, (id) => rain[id] ?? 0).sort();
  const dry = sorted[Math.trunc((sorted.length * DRY) / 1000)] ?? 0;
  const wet = sorted[Math.trunc((sorted.length * (1000 - WET)) / 1000)] ?? 0;
  return temperatures.map((temperature, id) => {
    const amount = rain[id] ?? 0;
    return { temperature, rainfall: amount < dry ? 'dry' : amount >= wet ? 'wet' : 'medium' };
  });
}
