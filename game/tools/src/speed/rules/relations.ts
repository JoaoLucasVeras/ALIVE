import { mainTerrain } from '@alive/mapgen';
import type { Fx } from '@alive/sim';
import { add, div, fx, max, min, mul, sub } from '@alive/sim';
import type { Ground } from '../ground.ts';
import type { Civilisation, TestWorld } from '../test-world.ts';

/** Stand-in for diplomacy: this civilisation's deals run, and trust drifts toward zero. */
export function keepDeals(world: TestWorld, civ: Civilisation): void {
  for (const deal of world.deals) {
    if (deal.from !== civ.id) continue;
    const ours = world.stores[civ.id];
    const theirs = world.stores[deal.to];
    if (!ours || !theirs) continue;
    const sent = min(deal.amount, ours.amounts[deal.give] ?? fx(0));
    ours.amounts[deal.give] = sub(ours.amounts[deal.give] ?? fx(0), sent);
    ours.amounts[deal.get] = add(ours.amounts[deal.get] ?? fx(0), sent);
    civ.trust[deal.to] = min(fx(100), add(civ.trust[deal.to] ?? fx(0), fx(0.1)));
  }
  civ.trust = civ.trust.map((trust) => sub(trust, mul(trust, fx(0.01))));
}

/** Stand-in for war: compares both sides' strength along every region of the shared border. */
export function fight(world: TestWorld, ground: Ground, civ: Civilisation): void {
  if (civ.atWar.length === 0) return;
  const strength = new Array<Fx>(world.civilisations.length).fill(fx(0));
  for (const settlement of world.settlements) {
    if (settlement.civ < 0) continue;
    const store = world.stores[settlement.store];
    const supplies = min(fx(1), div(store?.amounts[0] ?? fx(0), fx(100)));
    const before = strength[settlement.civ] ?? fx(0);
    strength[settlement.civ] = add(before, mul(mul(settlement.people, fx(0.1)), supplies));
  }
  for (const region of world.regions) {
    if (region.owner !== civ.id) continue;
    for (const id of ground.near[region.id] ?? []) {
      const across = world.regions[id];
      if (!across || across.owner === null || !civ.atWar.includes(across.owner)) continue;
      const terrain = mainTerrain(region);
      const hold = terrain === 'hills' || terrain === 'mountain' ? fx(1.5) : fx(1);
      const push = mul(
        div(strength[across.owner] ?? fx(0), add(strength[civ.id] ?? fx(0), fx(1))),
        fx(0.5),
      );
      const claim = region.claims.find((c) => c.civ === civ.id);
      if (claim) claim.strength = max(fx(0), sub(claim.strength, div(push, hold)));
    }
  }
}

/** Stand-in for victory: every condition is counted again. */
export function countVictory(world: TestWorld, civ: Civilisation): void {
  let score = 0;
  for (const settlement of world.settlements) {
    if (settlement.civ === civ.id) score += Math.trunc(settlement.people / 1000);
  }
  for (const region of world.regions) if (region.owner === civ.id) score += 10;
  for (const known of civ.known) if (known) score += 20;
  civ.score = score;
}
