import type { GameData } from '@alive/data';
import { neighbourIds } from '@alive/hex';
import type { Fog } from './region.ts';
import { FOG } from './region.ts';
import type { World } from './world.ts';

type SightRules = { defaults: Pick<GameData['defaults'], 'sight'> };

/**
 * Works out afresh what every people sees: from the land it holds, its settlements and its scouts,
 * and through the eyes of peoples who share their maps. What it saw until now stays seen.
 *
 * Everybody shares what they knew before today's update, so the order of the peoples never
 * matters. A shared view is only what the other people's own eyes see, not what others show it.
 */
export function updateSight(world: World, { defaults }: SightRules): void {
  const eyes = ownEyes(world, defaults.sight);
  for (const region of world.regions) {
    const before = [...region.fog];
    for (const { id: civ, mapsFrom } of world.civilisations) {
      let fog: Fog = before[civ] === FOG.unknown ? FOG.unknown : FOG.seen;
      if (eyes[civ]?.[region.id]) fog = FOG.visible;
      for (const other of mapsFrom) {
        if (eyes[other]?.[region.id]) fog = FOG.visible;
        else if (fog === FOG.unknown && (before[other] ?? FOG.unknown) !== FOG.unknown)
          fog = FOG.seen;
      }
      region.fog[civ] = fog;
    }
  }
}

/** For each people, and then for each region: above 0 if it sees it without help from others. */
function ownEyes(world: World, sight: SightRules['defaults']['sight']): Uint8Array[] {
  const from = world.civilisations.map((): [region: number, sight: number][] => []);
  for (const { id, owner } of world.regions) {
    if (owner !== null) from[owner]?.push([id, sight.ownedRegion]);
  }
  for (const { civ, regions } of world.settlements) {
    if (civ !== null) for (const id of regions) from[civ]?.push([id, sight.settlement]);
  }
  // Settlers look around as scouts do.
  for (const { civ, region } of world.movers) from[civ]?.push([region, sight.scout]);
  return from.map((places) => spread(world, places));
}

/**
 * How far sight still reaches in each region: its full distance plus one where it starts, one less
 * with every step away, and 0 where it does not come. Nothing blocks it.
 */
function spread(
  { size, regions }: Pick<World, 'size' | 'regions'>,
  from: readonly (readonly [region: number, sight: number])[],
): Uint8Array {
  const reach = new Uint8Array(regions.length);
  let most = 0;
  for (const [id, sight] of from) {
    reach[id] = Math.max(reach[id] ?? 0, sight + 1);
    most = Math.max(most, sight + 1);
  }
  for (let left = most; left > 1; left--) {
    for (let id = 0; id < reach.length; id++) {
      if (reach[id] !== left) continue;
      for (const near of neighbourIds(size, id)) {
        if ((reach[near] ?? 0) < left - 1) reach[near] = left - 1;
      }
    }
  }
  return reach;
}

/**
 * Lets a people see around a region at once, until the next daily update. For whoever moves during
 * the day, so that no land they pass is missed.
 */
export function lookAround(
  world: Pick<World, 'size' | 'regions'>,
  civ: number,
  region: number,
  sight: number,
): void {
  setFog(world, region, civ, FOG.visible);
  spread(world, [[region, sight]]).forEach((reach, id) => {
    if (reach > 0) setFog(world, id, civ, FOG.visible);
  });
}

/**
 * Puts regions on a people's map without anyone going there: how cartography, or a map it is
 * given, shows land. It learns the land, but not who holds it. Hidden ore is `canFind`.
 */
export function reveal(
  world: Pick<World, 'regions'>,
  civ: number,
  regions: readonly number[],
): void {
  for (const id of regions) {
    if (world.regions[id]?.fog[civ] !== FOG.visible) setFog(world, id, civ, FOG.seen);
  }
}

/** Refuses a region or people that does not exist, instead of quietly making a list longer. */
function setFog({ regions }: Pick<World, 'regions'>, id: number, civ: number, fog: Fog): void {
  const region = regions[id];
  if (region?.fog[civ] === undefined) throw new RangeError(`No region ${id} or people ${civ}`);
  region.fog[civ] = fog;
}
