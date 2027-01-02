import type { GameData, Ingredient } from '@alive/data';
import type { Site } from '../construction.ts';
import { costOf } from '../construction.ts';
import type { Fx } from '../fx.ts';
import { add, fx, max, min, mul, sub } from '../fx.ts';
import { partsFor, totalOf } from '../materials.ts';
import { layRoads } from '../road-plan.ts';
import { strengthsOf } from '../roles.ts';
import type { Settlement } from '../settlement.ts';
import type { Store } from '../store.ts';
import { amountOf, takeOut } from '../store.ts';
import type { World } from '../world.ts';

/** What buildings that still wait have gathered so far, by good. Later ones leave it alone. */
type Kept = Map<string, Fx>;

/**
 * Builders work through the list of their place, the most important building first, up to five on
 * each. All materials of a building are taken when its work begins, so one that has begun always gets
 * finished. While one waits for materials, those behind it only get what it can spare.
 */
export function construct(world: World, data: GameData): void {
  const kinds = new Map(data.buildings.map((row) => [row.id, row]));
  const known = new Map(world.civilisations.map((row) => [row.id, new Set(row.technologies)]));
  const stores = new Map(world.stores.map((store) => [store.id, { store, kept: new Map() }]));
  // Where places share a store, the smallest takes its materials first. It needs the fewest.
  const homes = [...world.settlements].sort((a, b) => a.people - b.people || a.id - b.id);
  for (const home of homes) {
    const shared = home.store === null ? undefined : stores.get(home.store);
    if (!shared || home.sites.length === 0) continue;
    // Independent peoples know nothing yet.
    const technologies = (home.civ === null ? undefined : known.get(home.civ)) ?? new Set<string>();
    const rate = mul(home.workRate, strengthsOf(home, data).building);
    const most = mul(fx(data.defaults.construction.buildersPerBuilding), rate);
    let left = mul(fx(buildersAt(home)), rate);
    const unfinished: Site[] = [];
    for (const site of home.sites) {
      const kind = kinds.get(site.building);
      if (!kind) throw new RangeError(`No such building: ${site.building}`);
      site.stopped = null;
      if (left > 0 && site.work === 0) {
        site.stopped =
          kind.technology !== null && !technologies.has(kind.technology)
            ? { why: 'technology' }
            : takeMaterials(shared.store, shared.kept, costOf(kind, technologies, data));
      }
      if (left > 0 && site.stopped === null) {
        const done = min(min(left, most), sub(kind.days, site.work));
        site.work = add(site.work, done);
        left = sub(left, done);
      }
      if (site.work >= kind.days) home.buildings.push(site.building);
      else unfinished.push(site);
    }
    home.sites = unfinished;
  }
  layRoads(world, data);
}

const buildersAt = ({ jobs }: Settlement): number =>
  jobs.reduce((sum, { kind, workers }) => sum + (kind === 'build' ? workers : 0), 0);

/** Takes everything a building costs. If something is short, it says what, and keeps the rest for it. */
function takeMaterials(store: Store, kept: Kept, cost: readonly Ingredient[]): Site['stopped'] {
  // On paper first: nothing leaves the store unless all of it is there.
  const wanted: Kept = new Map(kept);
  const free = (good: string): Fx =>
    max(fx(0), sub(amountOf(store, good), wanted.get(good) ?? fx(0)));
  const bill = cost.map((material) => {
    const parts = partsFor(material, free);
    for (const { good, amount } of parts) {
      wanted.set(good, add(wanted.get(good) ?? fx(0), amount));
    }
    return { material, parts };
  });
  const missing = bill.filter(({ material, parts }) => totalOf(parts) < material.qty);
  if (missing.length > 0) {
    for (const [good, amount] of wanted) kept.set(good, amount);
    return { why: 'materials', missing: missing.map(({ material }) => [...material.goods]) };
  }
  for (const { good, amount } of bill.flatMap(({ parts }) => parts)) takeOut(store, good, amount);
  return null;
}
