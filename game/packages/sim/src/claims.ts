import type { GameData } from '@alive/data';
import type { GridSize } from '@alive/hex';
import { neighbourIds } from '@alive/hex';
import { isWater } from '@alive/mapgen';
import { hasBorder } from './civilisation.ts';
import { depositsIn } from './deposit.ts';
import type { Fx } from './fx.ts';
import { add, fx, max, min, mul } from './fx.ts';
import type { Region } from './region.ts';
import { claimStrength, FOG, isContested, setClaim } from './region.ts';
import type { Settlement } from './settlement.ts';
import { isAhead } from './spreading.ts';
import { tierRow } from './tiers.ts';
import { workedLand } from './worked-land.ts';
import type { World } from './world.ts';

/** The regions that a place can claim: those around the ones it covers, as far as its tier reaches. Sorted. */
export function claimReach(
  size: GridSize,
  home: Pick<Settlement, 'tier' | 'regions'>,
  data: Pick<GameData, 'tiers'>,
): number[] {
  const reached = new Set(home.regions);
  let edge = [...home.regions];
  for (let ring = tierRow(home, data)?.claimReach ?? 0; ring > 0; ring--) {
    edge = [...new Set(edge.flatMap((id) => neighbourIds(size, id)))].filter(
      (id) => !reached.has(id),
    );
    for (const id of edge) reached.add(id);
  }
  return [...reached].filter((id) => !home.regions.includes(id)).sort((a, b) => a - b);
}

/** Where the people of a place are at work today: what they gather lies there, or they have a field there. */
export function landAtWork(
  world: Pick<World, 'size' | 'regions' | 'settlements' | 'deposits'>,
  home: Settlement,
  data: Pick<GameData, 'resources' | 'defaults'>,
): ReadonlySet<number> {
  const gathered = new Set(
    home.jobs.flatMap((job) => (job.kind === 'gather' && job.workers > 0 ? [job.resource] : [])),
  );
  const farms = data.resources.some(({ id, raisedIn }) => raisedIn && gathered.has(id));
  const grows = new Set(data.resources.flatMap(({ id, raisedIn }) => (raisedIn ? [id] : [])));
  return new Set(
    workedLand(world, home, data).filter((id) => {
      const land = world.regions[id];
      if (!land) return false;
      if (farms && land.farmed) return true;
      const used = depositsIn(world, id).filter(({ left }) => left === 0);
      return land.resources.some(
        (resource) =>
          gathered.has(resource) &&
          !grows.has(resource) &&
          !used.some((deposit) => deposit.resource === resource),
      );
    }),
  );
}

/** How much the claims of a people grow today, by region, sorted. `toward` is where the player ordered it to grow. */
function growthOf(
  world: World,
  civ: number,
  data: GameData,
  canGrow: (region: number) => boolean,
  toward: number | undefined,
): [region: number, more: Fx][] {
  const { perDay, workedPerDay, orderedMultiplier } = data.defaults.claims;
  const growth = new Map<number, Fx>();
  for (const home of world.settlements) {
    if (home.civ !== civ) continue;
    const reach = claimReach(world.size, home, data).filter(canGrow);
    if (reach.length === 0) continue;
    const atWork = landAtWork(world, home, data);
    for (const id of reach) {
      const usual = atWork.has(id) ? workedPerDay : perDay;
      const ahead = toward !== undefined && isAhead(world.size, home, id, toward);
      // Land near two places of one people grows as fast as the better one makes it.
      const more = ahead ? mul(usual, orderedMultiplier) : usual;
      growth.set(id, max(growth.get(id) ?? fx(0), more));
    }
  }
  return [...growth].sort(([a], [b]) => a - b);
}

/** Dry land that nobody holds and nobody lives on, and that the people sees today. */
const canClaim = (land: Region, civ: number, covered: ReadonlySet<number>): boolean =>
  !isWater(land) && land.owner === null && !covered.has(land.id) && land.fog[civ] === FOG.visible;

/**
 * The land around the places of each people with a border slowly becomes its own. What somebody holds is
 * never lost here. Land that two peoples claim stays nobody's until that is settled, so the order of the
 * peoples does not matter. `toward` has the region that each people was ordered to grow to.
 */
export function growClaims(
  world: World,
  data: GameData,
  toward: ReadonlyMap<number, number> = new Map(),
): void {
  const { full } = data.defaults.claims;
  const covered = new Set(world.settlements.flatMap(({ regions }) => regions));
  const grown: Region[] = [];
  for (const people of world.civilisations) {
    if (!hasBorder(people)) continue;
    const { id: civ } = people;
    const canGrow = (id: number): boolean => {
      const land = world.regions[id];
      return land !== undefined && canClaim(land, civ, covered);
    };
    for (const [id, more] of growthOf(world, civ, data, canGrow, toward.get(civ))) {
      const land = world.regions[id];
      if (!land) continue;
      setClaim(land, civ, min(full, add(claimStrength(land, civ), more)));
      grown.push(land);
    }
  }
  for (const land of grown) {
    const [claim] = land.claims;
    if (claim && !isContested(land, claim.civ) && claim.strength >= full) land.owner = claim.civ;
  }
}
