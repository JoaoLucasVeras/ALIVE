import type { GameData } from '@alive/data';
import type { Hardship, Region, RegionView, World } from '@alive/sim';
import { canFind, dayOf, FOG, hardshipsOn, knownRoads, viewRegion } from '@alive/sim';
import type { PlayerView, RowChanges, ViewChanges } from './player-view.ts';
import { applyChanges, storesOf, viewWorld } from './player-view.ts';
import { sameData } from './same-data.ts';

/**
 * Finds what changed for one people since it was last asked. It compares the world with a copy of
 * what the screen was told, so no rule of the game has to report its changes, and none can be
 * forgotten. It makes new objects only for what changed.
 */
export class ViewFeed {
  #told: PlayerView;
  readonly #data: GameData;
  /** The resources this people can find, and the technologies that was worked out for. */
  #finds = new Set<string>();
  #technologies: readonly string[] | undefined;

  constructor(world: World, people: number, data: GameData) {
    this.#data = data;
    this.#told = viewWorld(world, people, data);
    this.#learn(world);
  }

  /** Everything the screen has been told so far. */
  get told(): PlayerView {
    return this.#told;
  }

  /** What is new, or undefined when nothing is, not even the time. */
  next(world: World): ViewChanges | undefined {
    const told = this.#told;
    const { people } = told;
    const civilisation = world.civilisations[people];
    const isOwn = ({ civ }: { civ: number | null }): boolean => civ === people;
    const regions = this.#regions(world);
    const settlements = rowChanges(told.settlements, world.settlements.filter(isOwn));
    const stores = rowChanges(told.stores, storesOf(world, people));
    const movers = rowChanges(told.movers, world.movers.filter(isOwn));
    const roads = rowChanges(told.roads, knownRoads(world, people));
    const itself = !sameData(told.civilisation, civilisation);
    const same = !regions && !settlements && !stores && !movers && !roads && !itself;
    if (told.tick === world.tick && same) return undefined;
    const changes: ViewChanges = structuredClone({
      tick: world.tick,
      ...(regions && { regions }),
      ...(itself && { civilisation }),
      ...(settlements && { settlements }),
      ...(stores && { stores }),
      ...(movers && { movers }),
      ...(roads && { roads }),
    });
    this.#told = applyChanges(told, changes);
    return changes;
  }

  #regions(world: World): RegionView[] | undefined {
    const { people, regions: told } = this.#told;
    // A new technology can show ore in land that did not change itself.
    const learned = this.#learn(world);
    const hardships = hardshipsOn(world, dayOf(world), this.#data);
    const changed: RegionView[] = [];
    let deposit = 0;
    for (const region of world.regions) {
      // Deposits are sorted by region, so one walk through both lists is enough.
      while ((world.deposits[deposit]?.region ?? Infinity) < region.id) deposit++;
      const before = told[region.id] ?? null;
      const known = region.fog[people] !== FOG.unknown;
      if (!known && !before) continue;
      if (
        !learned &&
        known &&
        before &&
        this.#isSame(world, region, before, deposit, hardships.get(region.id))
      )
        continue;
      const now = viewRegion(world, people, region.id, this.#data, hardships);
      if (now && !(learned && sameData(before, now))) changed.push(now);
    }
    return changed.length > 0 ? changed : undefined;
  }

  /**
   * Whether the screen already knows this region as it is. The land under it never changes in a
   * game. `deposit` is where the region's deposits begin.
   */
  #isSame(
    { deposits }: World,
    region: Region,
    told: RegionView,
    deposit: number,
    hardship?: Hardship,
  ): boolean {
    const { now } = told;
    const visible = region.fog[this.#told.people] === FOG.visible;
    if (!now || !visible) return !now && !visible;
    if (now.owner !== region.owner || now.fertility !== region.fertility) return false;
    if (!sameData(now.hardship, hardship ?? null)) return false;
    if (!sameData(now.claims, region.claims)) return false;
    let found = 0;
    for (let i = deposit; deposits[i]?.region === region.id; i++) {
      const held = deposits[i];
      if (!held || !this.#finds.has(held.resource)) continue;
      if (!sameData(now.deposits[found], held)) return false;
      found += 1;
    }
    return found === now.deposits.length;
  }

  /** Looks up again what this people can find. True if it knows other technologies than before. */
  #learn(world: World): boolean {
    const civilisation = world.civilisations[this.#told.people];
    if (!civilisation || sameData(this.#technologies, civilisation.technologies)) return false;
    this.#technologies = [...civilisation.technologies];
    const all = this.#data.deposits.flatMap(({ resources }) => resources);
    this.#finds = new Set(all.filter((id) => canFind(civilisation, id, this.#data)));
    return true;
  }
}

/** Compares the rows a people may know with what was told. Both are sorted by id. */
function rowChanges<T extends { id: number }>(
  told: readonly T[],
  rows: readonly T[],
): RowChanges<T> | undefined {
  const changed: T[] = [];
  const removed: number[] = [];
  let at = 0;
  for (const row of rows) {
    for (; (told[at]?.id ?? Infinity) < row.id; at++) removed.push(told[at]?.id ?? 0);
    const before = told[at]?.id === row.id ? told[at++] : undefined;
    if (!sameData(before, row)) changed.push(row);
  }
  for (; at < told.length; at++) removed.push(told[at]?.id ?? 0);
  return changed.length + removed.length > 0 ? { changed, removed } : undefined;
}
