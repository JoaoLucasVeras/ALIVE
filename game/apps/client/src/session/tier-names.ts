import type { Tier } from '@alive/sim';

/** How the panels and the map write the size of a settlement. */
export const TIER_NAMES: Readonly<Record<Tier, string>> = {
  camp: 'Camp',
  village: 'Village',
  town: 'Town',
  city: 'City',
};
