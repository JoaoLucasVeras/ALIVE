import type { Resource, ResourcePlace } from '@alive/data';
import { SCALE } from '@alive/data/fx';
import { createStream, shuffle } from '@alive/data/rng';
import type { Grid } from './grid.ts';
import { across } from './grid.ts';
import type { Land } from './land.ts';
import { isWater, mainTerrain } from './land.ts';
import { farFrom } from './spread.ts';

/** The part of a resource's design data that says where it lies. */
export type LyingResource = Pick<Resource, 'id' | 'places'>;

/** Whether a region is a place of this kind. */
export function fitsPlace(grid: Grid, regions: readonly Land[], land: Land, place: ResourcePlace) {
  const { ground, patches, temperatures, beside } = place;
  if (ground) {
    const has = patches
      ? land.mix.some(({ terrain }) => ground.includes(terrain))
      : ground.includes(mainTerrain(land));
    if (!has) return false;
  }
  if (temperatures && !temperatures.includes(land.temperature)) return false;
  if (!beside) return true;
  return beside.some((water) => {
    if (water === 'coast') return land.coast;
    if (water === 'river') return land.rivers.length > 0;
    return [0, 1, 2, 3, 4, 5].some((edge) => {
      const other = regions[across(grid, land.id, edge)];
      return other !== undefined && mainTerrain(other) === 'lake';
    });
  });
}

/** The regions of each resource, by its id. */
export type Lying = ReadonlyMap<string, readonly number[]>;

/**
 * Gives every region its resources, and returns where each one lies. Each resource has luck of its own, so a new row in the design
 * data moves none of the others.
 */
export function placeResources(
  grid: Grid,
  regions: readonly Land[],
  isOverseas: (id: number) => boolean,
  resources: readonly LyingResource[],
  seed: number,
): Lying {
  const dry = regions.filter((land) => !isWater(land));
  const lying = new Map<string, number[]>();
  for (const { id, places } of resources) {
    const luck = createStream(seed, `resource ${id}`);
    const taken = new Uint8Array(grid.count);
    const lies: number[] = [];
    for (const place of places) {
      // Home and overseas each get their part, so that no resource lies only across the ocean.
      const home: number[] = [];
      const overseas: number[] = [];
      // Water holds something only where the design names that kind of water.
      const wet = place.ground?.some((ground) => ground === 'sea' || ground === 'lake');
      for (const land of wet ? regions : dry) {
        if (taken[land.id] === 1 || !fitsPlace(grid, regions, land, place)) continue;
        const far = isOverseas(land.id);
        if (place.overseas && !far) continue;
        taken[land.id] = 1;
        (far ? overseas : home).push(land.id);
      }
      for (const fits of [home, overseas]) {
        if (fits.length === 0) continue;
        const wanted = Math.max(1, Math.round((fits.length * place.percent) / (100 * SCALE)));
        let left = wanted;
        for (const region of wanted < fits.length ? shuffle(luck, fits) : fits) {
          if (left === 0) break;
          if (place.apart > 0 && !farFrom(grid, region, lies, place.apart)) continue;
          lies.push(region);
          left--;
        }
      }
    }
    for (const region of lies) regions[region]?.resources.push(id);
    lying.set(id, lies);
  }
  return lying;
}

/** Accepts the regions that have at least one of these resources. */
export function has(lying: Lying, ids: readonly string[]): (id: number) => boolean {
  const found = new Set(ids.flatMap((id) => lying.get(id) ?? []));
  return (id) => found.has(id);
}
