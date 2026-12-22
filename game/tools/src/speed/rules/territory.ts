import { isWater } from '@alive/mapgen';
import { add, div, FOG, fx, min, mul, sub } from '@alive/sim';
import type { Ground } from '../ground.ts';
import type { Civilisation, Region, TestWorld } from '../test-world.ts';
import { around } from '../test-world.ts';

/** How far a place's influence reaches, by tier. */
const INFLUENCE = [1, 2, 3, 4];
const SIGHT = [2, 3, 4, 5];

/** What never changes for a place: the regions near it. Worked out once, kept outside the world. */
export interface Nearby {
  influence: number[][];
  sight: number[][];
  /** For each region, the places whose influence reaches it, and from how far. */
  reachedBy: { settlement: number; steps: number }[][];
}

export function findNearby(world: TestWorld, ground: Ground): Nearby {
  const influence = world.settlements.map((s) => around(ground, s.region, INFLUENCE[s.tier] ?? 1));
  const reachedBy: Nearby['reachedBy'] = world.regions.map(() => []);
  influence.forEach((regions, settlement) => {
    regions.forEach((region, place) => {
      // `around` lists 1 region, then 6, 12, 18 and 24.
      const steps = place < 1 ? 0 : place < 7 ? 1 : place < 19 ? 2 : place < 37 ? 3 : 4;
      reachedBy[region]?.push({ settlement, steps });
    });
  });
  return {
    influence,
    sight: world.settlements.map((s) => around(ground, s.region, SIGHT[s.tier] ?? 2)),
    reachedBy,
  };
}

/** Stand-in for territory: every claim on a region is added up again, and the strongest owns it. */
export function settleOwner(world: TestWorld, nearby: Nearby, region: Region): void {
  if (isWater(region)) return;
  const claims: Region['claims'] = [];
  for (const { settlement: id, steps } of nearby.reachedBy[region.id] ?? []) {
    const settlement = world.settlements[id];
    if (!settlement || settlement.civ < 0) continue;
    const strength = div(mul(settlement.people, fx(1.5)), fx(1 + steps * steps));
    const own = claims.find((claim) => claim.civ === settlement.civ);
    if (own) own.strength = add(own.strength, strength);
    else claims.push({ civ: settlement.civ, strength });
  }
  claims.sort((a, b) => a.civ - b.civ);
  // The meter tips slowly from what it was.
  for (const claim of claims) {
    const before = region.claims.find((old) => old.civ === claim.civ)?.strength ?? claim.strength;
    claim.strength = add(mul(before, fx(0.95)), mul(claim.strength, fx(0.05)));
  }
  region.claims = claims;
  const [first, second] = [...claims].sort((a, b) => b.strength - a.strength || a.civ - b.civ);
  region.owner = first?.civ ?? null;
  region.contested = !!first && !!second && second.strength * 10 > first.strength * 7;
}

/** Stand-in for fog: what was seen turns to "seen before", then every place looks around. */
export function lookAround(world: TestWorld, nearby: Nearby, civ: Civilisation): void {
  const see = (id: number): void => {
    const region = world.regions[id];
    if (region) region.fog[civ.id] = FOG.visible;
  };
  for (const { fog } of world.regions) {
    if (fog[civ.id] === FOG.visible) fog[civ.id] = FOG.seen;
  }
  for (const settlement of world.settlements) {
    if (settlement.civ !== civ.id) continue;
    for (const id of nearby.sight[settlement.id] ?? []) see(id);
  }
  for (const mover of world.movers) {
    if (mover.civ === civ.id) see(mover.route[mover.at] ?? 0);
  }
}

/** Stand-in for the environment: what grows back, and tired fields. */
export function regrow(region: Region): void {
  for (const deposit of region.deposits) {
    deposit.left = min(deposit.size, add(deposit.left, mul(deposit.size, fx(0.01))));
  }
  region.fertility = region.owner !== null ? sub(region.fertility, fx(0.001)) : fx(1);
  if (region.fertility < fx(0.5)) region.fertility = fx(1);
}
