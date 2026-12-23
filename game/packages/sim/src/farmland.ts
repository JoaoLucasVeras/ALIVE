import type { GameData } from '@alive/data';
import { isWater } from '@alive/mapgen';
import type { Fx } from './fx.ts';
import { add, div, fx, max, min, sub } from './fx.ts';
import type { Region } from './region.ts';

/** Land nobody has farmed: 1, the best it can be. */
export const FULL_FERTILITY = fx(1);

type FarmlandRules = { defaults: Pick<GameData['defaults'], 'farmland'> };

/**
 * Farms a region today, which tires its soil. More fields in one region tire it only once a day.
 * With `steady`, as crop rotation allows, the soil is neither tired nor rested.
 */
export function farm(region: Region, { defaults }: FarmlandRules, steady = false): void {
  if (isWater(region)) throw new RangeError(`Region ${region.id} is water and cannot be farmed`);
  if (region.farmed) return;
  region.farmed = true;
  if (steady) return;
  const lost = div(defaults.farmland.fertilityLossPercentPerDay, fx(100));
  region.fertility = max(fx(0), sub(region.fertility, lost));
}

/** Ends the day for a region's soil: it recovers, unless it was farmed today. */
export function restSoil(region: Region, { defaults }: FarmlandRules): void {
  if (region.farmed) region.farmed = false;
  else if (region.fertility < FULL_FERTILITY && !isWater(region)) {
    const won: Fx = div(defaults.farmland.fertilityRestPercentPerDay, fx(100));
    region.fertility = min(FULL_FERTILITY, add(region.fertility, won));
  }
}
