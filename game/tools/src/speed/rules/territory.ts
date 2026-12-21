import { add, div, fx, min, mul, sub } from '@alive/sim';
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
  if (region.terrain === 'water') return;
  const claims: Region['claims'] = [];
  for (const { settlement: id, steps } of nearby.reachedBy[region.id] ?? []) {
    const settlement = world.settlements[id];
    if (!settlement || settlement.civ < 0) continue;
    const strength = div(mul(settlement.people, fx(1.5)), fx(1 + steps * steps));
    const own = claims.find((claim) => claim.civ === settlement.civ);
    if (own) own.influence = add(own.influence, strength);
    else claims.push({ civ: settlement.civ, influence: strength });
  }
  claims.sort((a, b) => a.civ - b.civ);
  // The meter tips slowly from what it was.
  for (const claim of claims) {
    const before = region.claims.find((old) => old.civ === claim.civ)?.influence ?? claim.influence;
    claim.influence = add(mul(before, fx(0.95)), mul(claim.influence, fx(0.05)));
  }
  region.claims = claims;
  const [first, second] = [...claims].sort((a, b) => b.influence - a.influence || a.civ - b.civ);
  region.owner = first?.civ ?? -1;
  region.contested = !!first && !!second && second.influence * 10 > first.influence * 7;
}

/** Stand-in for fog: what was seen turns to "seen before", then every place looks around. */
export function lookAround(world: TestWorld, nearby: Nearby, civ: Civilisation): void {
  for (let id = 0; id < civ.fog.length; id++) if (civ.fog[id] === 2) civ.fog[id] = 1;
  for (const settlement of world.settlements) {
    if (settlement.civ !== civ.id) continue;
    for (const id of nearby.sight[settlement.id] ?? []) civ.fog[id] = 2;
  }
  for (const mover of world.movers) {
    if (mover.civ === civ.id) civ.fog[mover.route[mover.at] ?? 0] = 2;
  }
}

/** Stand-in for the environment: what grows back, and tired fields. */
export function regrow(region: Region): void {
  for (const deposit of region.deposits) {
    deposit.left = min(deposit.size, add(deposit.left, mul(deposit.size, fx(0.01))));
  }
  region.fertility = region.owner >= 0 ? sub(region.fertility, fx(0.001)) : fx(1);
  if (region.fertility < fx(0.5)) region.fertility = fx(1);
}
