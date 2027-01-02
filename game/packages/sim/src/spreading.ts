import type { GameData } from '@alive/data';
import type { GridSize } from '@alive/hex';
import { distance, idToCell, neighbourIds } from '@alive/hex';
import type { Land } from '@alive/mapgen';
import { isWater, mainTerrain } from '@alive/mapgen';
import { depositsIn } from './deposit.ts';
import { FULL_FERTILITY } from './farmland.ts';
import { mul, SCALE } from './fx.ts';
import type { Claim, Region } from './region.ts';
import type { Settlement } from './settlement.ts';
import { TIERS } from './settlement.ts';
import type { World } from './world.ts';

type Rules = Pick<GameData, 'tiers'> & { defaults: Pick<GameData['defaults'], 'spreading'> };
type Place = Pick<Settlement, 'civ' | 'tier' | 'regions' | 'people'>;

/** What has to be known of a region to tell whether a place can take it. The screen knows this much too. */
export interface Ground extends Pick<Land, 'mix'> {
  owner: number | null;
  claims: readonly Claim[];
}

/**
 * How a place stands with its land. `room`: there is enough. `spreading`: a region is on its way. The
 * others are crowded: a larger `tier` could cover more, no `land` around it is free, or it is as large as
 * any place gets.
 */
export type SpreadState = 'room' | 'spreading' | 'tier' | 'land' | 'largest';

/** How many regions its people fill. */
const regionsFilled = ({ people }: Pick<Settlement, 'people'>, { defaults }: Rules): number =>
  Math.max(1, Math.ceil(Math.trunc(people / SCALE) / defaults.spreading.peoplePerRegion));

/** How many people its regions have room for. */
export const roomOnLand = (
  { regions }: Pick<Settlement, 'regions'>,
  { defaults }: { defaults: Pick<GameData['defaults'], 'spreading'> },
): number => regions.length * defaults.spreading.peoplePerRegion;

/** The regions where nobody lives after people were lost: the newest ones. */
export const emptyRegions = (
  home: Pick<Settlement, 'regions' | 'people'>,
  data: Rules,
): readonly number[] => home.regions.slice(regionsFilled(home, data));

export function spreadState(
  size: GridSize,
  groundOf: (region: number) => Ground | undefined,
  home: Place,
  taken: ReadonlySet<number>,
  data: Rules,
): SpreadState {
  if (regionsFilled(home, data) <= home.regions.length) return 'room';
  const most = data.tiers.find(({ id }) => id === home.tier)?.regions ?? home.regions.length;
  if (home.regions.length >= most) return home.tier === TIERS.at(-1) ? 'largest' : 'tier';
  const free = landBeside(size, home, data).some((id) => isFree(groundOf(id), id, home, taken));
  return free ? 'spreading' : 'land';
}

/** The same for the simulation, which knows all of the world. */
export const stateIn = (
  world: Pick<World, 'size' | 'regions' | 'settlements'>,
  home: Settlement,
  data: Rules,
): SpreadState =>
  spreadState(world.size, (id) => world.regions[id], home, landOfOthers(world, home), data);

/** More people than room, and no new region on its way. */
export const isCrowded = (state: SpreadState): boolean =>
  state === 'tier' || state === 'land' || state === 'largest';

/** Land that other places cover, of any people. Places can touch, and never merge. */
const landOfOthers = (
  { settlements }: Pick<World, 'settlements'>,
  home: Settlement,
): ReadonlySet<number> =>
  new Set(settlements.flatMap((other) => (other === home ? [] : other.regions)));

/** What touches a place and is near enough to its centre, sorted. */
function landBeside(size: GridSize, { regions }: Place, { defaults }: Rules): number[] {
  const centre = idToCell(size, regions[0] ?? 0);
  const { regionsFromCentre } = defaults.spreading;
  return [...new Set(regions.flatMap((id) => neighbourIds(size, id)))]
    .filter((id) => !regions.includes(id))
    .filter((id) => distance(centre, idToCell(size, id)) <= regionsFromCentre)
    .sort((a, b) => a - b);
}

/**
 * Dry and no mountain, under no other place, and no other people holds it or has a claim there. Until
 * borders are built, it does not have to lie inside the place's own.
 */
function isFree(
  ground: Ground | undefined,
  id: number,
  { civ }: Place,
  taken: ReadonlySet<number>,
): boolean {
  if (!ground || isWater(ground) || mainTerrain(ground) === 'mountain' || taken.has(id))
    return false;
  if (ground.owner !== null && ground.owner !== civ) return false;
  return ground.claims.every((claim) => claim.civ === civ);
}

/**
 * Where a place could go next, the best first, and equal ones by id. `toward` is a region that the player
 * ordered it to grow to.
 */
export function spreadChoices(
  world: Pick<World, 'size' | 'regions' | 'settlements' | 'deposits'>,
  home: Settlement,
  data: Rules,
  toward?: number,
): { region: number; points: number }[] {
  const { size, regions } = world;
  const { points } = data.defaults.spreading;
  const taken = landOfOthers(world, home);
  const centre = idToCell(size, home.regions[0] ?? 0);
  const steps = (a: number, b: number): number => distance(idToCell(size, a), idToCell(size, b));
  return landBeside(size, home, data)
    .flatMap((id) => {
      const land = regions[id];
      if (!land || !isFree(land, id, home, taken)) return [];
      const terrain = mainTerrain(land);
      const ground = points.ground.find((row) => row.terrain === terrain)?.points ?? 0;
      const water = land.coast || land.rivers.length > 0 ? points.water : 0;
      const touching = neighbourIds(size, id).filter((near) => home.regions.includes(near)).length;
      const ahead =
        toward !== undefined && steps(id, toward) < distance(centre, idToCell(size, toward));
      const out = distance(centre, idToCell(size, id)) - 1;
      const against = out * points.stepOut + (isWorked(world, land) ? points.worked : 0);
      const all = ground + water + touching * points.touching + (ahead ? points.ordered : 0);
      return [{ region: id, points: all - against }];
    })
    .sort((a, b) => b.points - a.points || a.region - b.region);
}

/** Whether people have fields in a region, or cut its forest. Both leave traces for a while. */
function isWorked(world: Pick<World, 'deposits'>, land: Region): boolean {
  return (
    land.farmed ||
    land.fertility < FULL_FERTILITY ||
    depositsIn(world, land.id).some(
      ({ resource, left, size }) => resource === 'wood' && left < size,
    )
  );
}

/** A place stands on this land from now on. It belongs to its people, and half its forest is gone. */
export function coverLand(
  world: Pick<World, 'regions' | 'deposits'>,
  { civ }: Pick<Settlement, 'civ'>,
  region: number,
  { defaults }: { defaults: Pick<GameData['defaults'], 'spreading'> },
): void {
  const land = world.regions[region];
  if (!land) throw new RangeError(`No region ${region}`);
  if (civ !== null) land.owner = civ;
  const { coveredLandMultiplier: left } = defaults.spreading;
  for (const deposit of depositsIn(world, region)) {
    if (deposit.resource !== 'wood') continue;
    deposit.size = mul(deposit.size, left);
    deposit.left = mul(deposit.left, left);
  }
}
