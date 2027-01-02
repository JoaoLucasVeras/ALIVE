import type { GameData } from '@alive/data';
import type { GridSize } from '@alive/hex';
import { distance, idToCell, neighbourIds } from '@alive/hex';
import type { Land } from '@alive/mapgen';
import { isWater, mainTerrain } from '@alive/mapgen';
import { hasBorder } from './civilisation.ts';
import { depositsIn } from './deposit.ts';
import { FULL_FERTILITY } from './farmland.ts';
import { mul, SCALE } from './fx.ts';
import type { Claim, Region } from './region.ts';
import { isContested } from './region.ts';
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
 * others are crowded: a larger `tier` could cover more, the free land around it is not inside the `border`
 * yet, no `land` around it is free, or it is as large as any place gets.
 */
export type SpreadState = 'room' | 'spreading' | 'tier' | 'border' | 'land' | 'largest';

/** What surrounds a place. */
export interface Surroundings {
  size: GridSize;
  groundOf: (region: number) => Ground | undefined;
  /** Land that other places cover. */
  taken: ReadonlySet<number>;
  /** Whether its people has a border. Then a place spreads only inside it. */
  border: boolean;
}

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
  { size, groundOf, taken, border }: Surroundings,
  home: Place,
  data: Rules,
): SpreadState {
  if (regionsFilled(home, data) <= home.regions.length) return 'room';
  const most = data.tiers.find(({ id }) => id === home.tier)?.regions ?? home.regions.length;
  if (home.regions.length >= most) return home.tier === TIERS.at(-1) ? 'largest' : 'tier';
  const free = landBeside(size, home, data).filter((id) => isFree(groundOf(id), id, home, taken));
  if (free.length === 0) return 'land';
  const open = !border || free.some((id) => groundOf(id)?.owner === home.civ);
  return open ? 'spreading' : 'border';
}

/** The same for the simulation, which knows all of the world. */
export const stateIn = (
  world: Pick<World, 'size' | 'regions' | 'settlements' | 'civilisations'>,
  home: Settlement,
  data: Rules,
): SpreadState => {
  const { size, regions } = world;
  const taken = landOfOthers(world, home);
  const border = staysInside(world, home);
  return spreadState({ size, groundOf: (id) => regions[id], taken, border }, home, data);
};

/** Whether a place spreads only inside its people's border. A band has none, and takes any free land. */
const staysInside = ({ civilisations }: Pick<World, 'civilisations'>, { civ }: Settlement) =>
  civilisations.some((people) => people.id === civ && hasBorder(people));

/** More people than room, and no new region on its way. */
export const isCrowded = (state: SpreadState): boolean =>
  state === 'tier' || state === 'border' || state === 'land' || state === 'largest';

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

/** Dry and no mountain, under no other place, and no other people holds it or has a claim there. */
function isFree(
  ground: Ground | undefined,
  id: number,
  { civ }: Place,
  taken: ReadonlySet<number>,
): boolean {
  if (!ground || isWater(ground) || mainTerrain(ground) === 'mountain' || taken.has(id))
    return false;
  if (ground.owner !== null && ground.owner !== civ) return false;
  return civ === null ? ground.claims.length === 0 : !isContested(ground, civ);
}

/**
 * Where a place could go next, the best first, and equal ones by id. `toward` is a region that the player
 * ordered it to grow to.
 */
export function spreadChoices(
  world: Pick<World, 'size' | 'regions' | 'settlements' | 'deposits' | 'civilisations'>,
  home: Settlement,
  data: Rules,
  toward?: number,
): { region: number; points: number }[] {
  const { size, regions } = world;
  const { points } = data.defaults.spreading;
  const taken = landOfOthers(world, home);
  const border = staysInside(world, home);
  const centre = idToCell(size, home.regions[0] ?? 0);
  return landBeside(size, home, data)
    .flatMap((id) => {
      const land = regions[id];
      if (!land || !isFree(land, id, home, taken)) return [];
      if (border && land.owner !== home.civ) return [];
      const terrain = mainTerrain(land);
      const ground = points.ground.find((row) => row.terrain === terrain)?.points ?? 0;
      const water = land.coast || land.rivers.length > 0 ? points.water : 0;
      const touching = neighbourIds(size, id).filter((near) => home.regions.includes(near)).length;
      const ahead = toward !== undefined && isAhead(size, home, id, toward);
      const out = distance(centre, idToCell(size, id)) - 1;
      const against = out * points.stepOut + (isWorked(world, land) ? points.worked : 0);
      const all = ground + water + touching * points.touching + (ahead ? points.ordered : 0);
      return [{ region: id, points: all - against }];
    })
    .sort((a, b) => b.points - a.points || a.region - b.region);
}

/** Whether a region lies in the direction of another one, seen from the centre of a place. */
export function isAhead(
  size: GridSize,
  { regions }: Pick<Settlement, 'regions'>,
  region: number,
  toward: number,
): boolean {
  const goal = idToCell(size, toward);
  return distance(idToCell(size, region), goal) < distance(idToCell(size, regions[0] ?? 0), goal);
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

/**
 * A place stands on this land from now on. It belongs to its people alone, whoever else had a claim, and
 * half its forest is gone.
 */
export function coverLand(
  world: Pick<World, 'regions' | 'deposits'>,
  { civ }: Pick<Settlement, 'civ'>,
  region: number,
  { defaults }: { defaults: Pick<GameData['defaults'], 'spreading' | 'claims'> },
): void {
  const land = world.regions[region];
  if (!land) throw new RangeError(`No region ${region}`);
  land.owner = civ;
  land.claims = civ === null ? [] : [{ civ, strength: defaults.claims.full }];
  const { coveredLandMultiplier: left } = defaults.spreading;
  for (const deposit of depositsIn(world, region)) {
    if (deposit.resource !== 'wood') continue;
    deposit.size = mul(deposit.size, left);
    deposit.left = mul(deposit.left, left);
  }
}
