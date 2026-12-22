import { isWater } from '@alive/mapgen';
import type { FocusArea, FocusLevel, Fx } from '@alive/sim';
import { add, div, FOCUS_AREAS, fx, min, mul, rng, sub } from '@alive/sim';
import type { Catalogue } from '../catalogue.ts';
import type { Ground } from '../ground.ts';
import type { Civilisation, TestWorld } from '../test-world.ts';

/** The limits of docs/AI_DESIGN.md, section 10. */
const MOST_GOALS = 40;
const MOST_WAYS = 5;
const LOOK_AHEAD = 15;
const WEIGHT: Record<FocusLevel, Fx> = { low: fx(0.5), normal: fx(1), high: fx(2) };

interface Goal {
  id: number;
  area: FocusArea | 'basics';
  need: Fx;
  asks: number;
  region: number;
  /** The best ways to reach it, as a score. */
  ways: Fx[];
}

/** Stand-in for the civilisation AI. Follows the six steps of docs/AI_DESIGN.md. */
export function plan(
  world: TestWorld,
  ground: Ground,
  catalogue: Catalogue,
  civ: Civilisation,
): void {
  // 1. Look: add up what there is, and carry today's change forward for a season.
  const goods = catalogue.goods.length;
  const have = new Array<Fx>(goods).fill(fx(0));
  const soon = new Array<Fx>(goods).fill(fx(0));
  let workers = 0;
  for (const settlement of world.settlements) {
    if (settlement.civ !== civ.id) continue;
    workers += Math.trunc((settlement.people * 6) / 10_000);
    const store = world.stores[settlement.store];
    if (!store) continue;
    for (let good = 0; good < goods; good++) {
      const amount = store.amounts[good] ?? fx(0);
      have[good] = add(have[good] ?? fx(0), amount);
      let later = amount;
      const change = store.change[good] ?? fx(0);
      for (let day = 0; day < LOOK_AHEAD && later > 0; day++) later = add(later, change);
      soon[good] = add(soon[good] ?? fx(0), later);
    }
  }

  // 2 and 3. Goals: what runs short, where to expand, and who to deal with.
  const goals: Goal[] = [];
  for (let good = 0; good < goods; good++) {
    const target = fx(workers);
    const need = sub(fx(1), min(fx(1), div(soon[good] ?? fx(0), add(target, fx(1)))));
    const ways = findWays(catalogue, have, good, 0).slice(0, MOST_WAYS);
    goals.push({ id: good, area: 'basics', need, asks: 5 + (good % 20), region: -1, ways });
  }
  for (const [region, points] of bestLand(world, ground, civ)) {
    const need = fx(Math.min(1000, points * 100) / 1000);
    goals.push({ id: 1000 + region, area: 'expansion', need, asks: 10, region, ways: [need] });
  }
  for (const deal of dealsWorthMaking(world, civ, have, goods)) {
    goals.push({
      id: 10_000 + deal.with * goods + deal.good,
      area: 'trade',
      need: deal.worth,
      asks: 2,
      region: -1,
      ways: [deal.worth],
    });
  }
  FOCUS_AREAS.forEach((area, i) => {
    goals.push({ id: 100_000 + i, area, need: fx(0.3), asks: 9, region: -1, ways: [fx(0.3)] });
  });

  // 4 and 5. Score and share out, then again with each area at Normal, for the reasons.
  goals.sort((a, b) => b.need - a.need || a.id - b.id);
  const kept = goals.slice(0, MOST_GOALS);
  const chosen = shareOut(kept, civ.guidance.focus, workers);
  const other = FOCUS_AREAS.filter((area) => civ.guidance.focus[area] !== 'normal').map((area) => ({
    area,
    plan: shareOut(kept, { ...civ.guidance.focus, [area]: 'normal' }, workers),
  }));

  // 6. Write down why.
  civ.reasons = chosen.map(({ goal, score, workers: given }) => {
    const without = other.find((o) => o.area === goal.area)?.plan.find((p) => p.goal === goal);
    const cause = without && without.workers !== given ? 'focus' : 'need';
    return { goal: goal.id, score, workers: given, cause, region: goal.region };
  });
  const [first, second] = chosen;
  // A rival's small surprise.
  if (
    first &&
    second &&
    second.score * 10 >= first.score * 9 &&
    rng.chance(world.rng.ai, fx(0.5))
  ) {
    civ.reasons.reverse();
  }
}

/** Works backward through the recipes to what is missing. The best way comes first. */
function findWays(catalogue: Catalogue, have: readonly Fx[], good: number, depth: number): Fx[] {
  const found: Fx[] = [];
  for (const recipe of catalogue.makers[good] ?? []) {
    for (const way of recipe.ways) {
      let days = fx(1);
      for (const input of way) {
        let best = fx(100);
        for (const choice of input.anyOf) {
          if ((have[choice] ?? 0) >= input.qty) best = min(best, fx(1));
          else if (depth < 4)
            best = min(
              best,
              div(
                fx(10),
                add(findWays(catalogue, have, choice, depth + 1)[0] ?? fx(0.1), fx(0.001)),
              ),
            );
        }
        days = add(days, best);
      }
      found.push(div(fx(10), days));
    }
  }
  return found.sort((a, b) => b - a);
}

/** Gives every known region points for a new settlement or a claim, and keeps the best ten. */
function bestLand(
  world: TestWorld,
  ground: Ground,
  civ: Civilisation,
): [region: number, points: number][] {
  const best: [number, number][] = [];
  for (const region of world.regions) {
    if (isWater(region) || region.owner === civ.id || !region.fog[civ.id]) continue;
    let points = region.owner !== null ? -2 : 0;
    let ours = false;
    for (const id of ground.near[region.id] ?? []) {
      const next = world.regions[id];
      if (!next) continue;
      if (next.owner === civ.id) ours = true;
      if (isWater(next)) points += 1;
      for (const deposit of next.deposits) if (deposit.left > fx(100)) points += 1;
    }
    if (ours) points += 5;
    if (points > 0) best.push([region.id, points]);
  }
  return best.sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 10);
}

/** Judges a swap of every good with every other civilisation. */
function dealsWorthMaking(world: TestWorld, civ: Civilisation, have: readonly Fx[], goods: number) {
  const found: { with: number; good: number; worth: Fx }[] = [];
  for (const other of world.civilisations) {
    if (other.id === civ.id) continue;
    const trust = civ.trust[other.id] ?? fx(0);
    const margin = trust > fx(40) ? fx(1) : trust > fx(0) ? fx(1.1) : fx(1.25);
    let best = fx(0);
    let which = 0;
    for (let good = 0; good < goods; good++) {
      const want = div(fx(100), add(have[good] ?? fx(0), fx(100)));
      const worth = div(mul(want, fx(1)), margin);
      if (worth > best) [best, which] = [worth, good];
    }
    found.push({ with: other.id, good: which, worth: best });
  }
  return found;
}

function shareOut(goals: readonly Goal[], focus: Record<FocusArea, FocusLevel>, workers: number) {
  const scored = goals.map((goal) => {
    const weight = goal.area === 'basics' ? fx(2) : WEIGHT[focus[goal.area]];
    const best = goal.ways.reduce((top, way) => (way > top ? way : top), fx(0));
    return { goal, score: add(mul(goal.need, weight), mul(best, fx(0.01))), workers: 0 };
  });
  scored.sort((a, b) => b.score - a.score || a.goal.id - b.goal.id);
  let left = workers;
  let open = scored.slice(0, 1 + Math.trunc(workers / 10));
  while (left > 0 && open.length > 0) {
    const total = open.reduce((sum, entry) => sum + entry.score, 0);
    let used = 0;
    for (const entry of open) {
      const fair = total > 0 ? Math.trunc((left * entry.score) / total) : 0;
      const given = Math.min(Math.max(1, fair), entry.goal.asks - entry.workers, left - used);
      entry.workers += given;
      used += given;
    }
    left -= used;
    open = open.filter((entry) => entry.workers < entry.goal.asks);
    if (used === 0) break;
  }
  return scored;
}
