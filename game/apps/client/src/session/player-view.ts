import type { GameData } from '@alive/data';
import type { GridSize } from '@alive/hex';
import type { Civilisation, Mover, RegionView, Road, Settlement, Store, World } from '@alive/sim';
import { dayOf, hardshipsOn, knownRoads, viewRegion } from '@alive/sim';

/**
 * Everything the screen gets of the world: what one people knows, and nothing more. Plain data.
 * Settlements and travellers are its own. Later steps add those of others that it can see.
 */
export interface PlayerView {
  /** The people this is the view of. */
  people: number;
  /** Ticks finished since the game began. */
  tick: number;
  size: GridSize;
  /** The region where this people begins. Null on a hand-made map that does not say. */
  start: number | null;
  /** By region id. Null for a region it has never seen. */
  regions: readonly (RegionView | null)[];
  civilisation: Civilisation;
  /** Sorted by id. */
  settlements: readonly Settlement[];
  /** What its settlements have in store. Sorted by id. */
  stores: readonly Store[];
  /** Sorted by id. */
  movers: readonly Mover[];
  /** Those it knows of, finished. Sorted by id. */
  roads: readonly Road[];
}

/** What is different from the last view. A part that is left out did not change. */
export interface ViewChanges {
  tick: number;
  /** Whole regions, sorted by id. */
  regions?: RegionView[];
  civilisation?: Civilisation;
  settlements?: RowChanges<Settlement>;
  stores?: RowChanges<Store>;
  movers?: RowChanges<Mover>;
  roads?: RowChanges<Road>;
}

export interface RowChanges<T> {
  /** New rows and rows that are different, whole. Sorted by id. */
  changed: T[];
  /** Ids of the rows that are gone. */
  removed: number[];
}

/** The whole view, made afresh. A copy, so it stays as it is when the world goes on. */
export function viewWorld(world: World, people: number, data: GameData): PlayerView {
  const civilisation = world.civilisations[people];
  if (!civilisation) throw new RangeError(`No people ${people}`);
  const hardships = hardshipsOn(world, dayOf(world), data);
  return structuredClone({
    people,
    tick: world.tick,
    size: world.size,
    start: world.starts[people] ?? null,
    regions: world.regions.map(({ id }) => viewRegion(world, people, id, data, hardships)),
    civilisation,
    settlements: world.settlements.filter(({ civ }) => civ === people),
    stores: storesOf(world, people),
    movers: world.movers.filter(({ civ }) => civ === people),
    roads: knownRoads(world, people),
  });
}

/** The stores that a people's settlements use. Only places of one people ever share a store. */
export function storesOf({ settlements, stores }: World, people: number): Store[] {
  const own = new Set(settlements.flatMap(({ civ, store }) => (civ === people ? [store] : [])));
  return stores.filter(({ id }) => own.has(id));
}

/** The next view. Parts that did not change are the same objects as before. */
export function applyChanges(view: PlayerView, changes: ViewChanges): PlayerView {
  const { tick, regions, civilisation, settlements, stores, movers, roads } = changes;
  const next = { ...view, tick };
  if (regions) {
    const all = [...view.regions];
    for (const region of regions) all[region.land.id] = region;
    next.regions = all;
  }
  if (civilisation) next.civilisation = civilisation;
  if (settlements) next.settlements = mergeRows(view.settlements, settlements);
  if (stores) next.stores = mergeRows(view.stores, stores);
  if (movers) next.movers = mergeRows(view.movers, movers);
  if (roads) next.roads = mergeRows(view.roads, roads);
  return next;
}

function mergeRows<T extends { id: number }>(
  rows: readonly T[],
  { changed, removed }: RowChanges<T>,
): T[] {
  const gone = new Set([...removed, ...changed.map(({ id }) => id)]);
  return [...rows.filter(({ id }) => !gone.has(id)), ...changed].sort((a, b) => a.id - b.id);
}
