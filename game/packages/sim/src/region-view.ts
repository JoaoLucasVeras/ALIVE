import type { GameData } from '@alive/data';
import type { Land } from '@alive/mapgen';
import type { Deposit } from './deposit.ts';
import { canFind, depositsIn } from './deposit.ts';
import type { Hardship } from './disasters.ts';
import { hardshipsOn } from './disasters.ts';
import type { Fx } from './fx.ts';
import type { Claim } from './region.ts';
import { FOG } from './region.ts';
import { dayOf } from './season.ts';
import type { World } from './world.ts';

/** What one people knows of a region. Panels, the map and the AI read this, never the region. */
export interface RegionView {
  /** The land. `resources` leaves out what this people cannot find yet. */
  land: Land;
  /** What only somebody who sees it today can tell. Null for land it only remembers. */
  now: {
    owner: number | null;
    claims: readonly Claim[];
    fertility: Fx;
    /** A drought or flood that comes, is here or has just gone. Null on most days. */
    hardship: Hardship | null;
    /** Without what this people cannot find yet. */
    deposits: readonly Deposit[];
  } | null;
}

/**
 * Null when the people has never seen the region. Do not change what it returns. Who asks for many
 * regions works out `hardships` once.
 */
export function viewRegion(
  world: Pick<World, 'regions' | 'civilisations' | 'deposits' | 'events' | 'tick'>,
  civ: number,
  id: number,
  data: Pick<GameData, 'deposits' | 'defaults'>,
  hardships = hardshipsOn(world, dayOf(world), data),
): RegionView | null {
  const region = world.regions[id];
  const people = world.civilisations[civ];
  if (!region || !people) throw new RangeError(`No region ${id} or people ${civ}`);
  if (region.fog[civ] === FOG.unknown) return null;
  const { col, row, mix, temperature, rainfall, rivers, coast, site } = region;
  const finds = (resource: string): boolean => canFind(people, resource, data);
  const resources = region.resources.filter(finds);
  return {
    land: { id, col, row, mix, temperature, rainfall, rivers, coast, site, resources },
    now:
      region.fog[civ] === FOG.visible
        ? {
            owner: region.owner,
            claims: region.claims,
            fertility: region.fertility,
            hardship: hardships.get(id) ?? null,
            deposits: depositsIn(world, id).filter(({ resource }) => finds(resource)),
          }
        : null,
  };
}
