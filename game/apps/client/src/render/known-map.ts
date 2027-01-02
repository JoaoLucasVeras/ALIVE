import { SCALE, toNumber } from '@alive/data/fx';
import type { GridSize } from '@alive/hex';
import { idToCell } from '@alive/hex';
import type { Land, Terrain as Ground } from '@alive/mapgen';
import type { RegionView } from '@alive/sim';
import { emptyRegions, roadBetween, TICKS_PER_DAY } from '@alive/sim';
import { DESIGN } from '../session/design-data.ts';
import type { PlayerView } from '../session/player-view.ts';
import { sameData } from '../session/same-data.ts';
import { beginOrder, carryOn, goesOnAfter } from './building-order.ts';
import { looksSame, regionsAround } from './changes.ts';
import { centre } from './map-units.ts';
import { keepRivers } from './rivers.ts';
import type {
  MapHome,
  MapScout,
  RoadLink,
  SampleMap,
  SampleRegion,
  Terrain,
} from './sample-map.ts';
import { withStreets } from './streets.ts';

const DRAWN: Readonly<Record<Ground, Terrain>> = {
  plains: 'plains',
  forest: 'forest',
  hills: 'hills',
  mountain: 'mountain',
  desert: 'desert',
  wetland: 'wetland',
  tundra: 'tundra',
  lake: 'water',
  sea: 'water',
};

/** Where the camp stands on the screen: a little above the middle, as in the mockup. */
export const BELOW_CAMP = 30;

/** The land and homes the player's people knows, ready to draw. `name` is what the people is called. */
export function knownMap(view: PlayerView, name: string): SampleMap {
  const home = view.settlements[0]?.regions[0] ?? view.start ?? 0;
  const { x, y } = centre(idToCell(view.size, home));
  const homes = homesOf(view, name);
  return {
    size: view.size,
    // Close enough to see people, also on a phone.
    start: { x, y: y + BELOW_CAMP, zoom: 1.45 },
    regions: view.regions.map((region, id) => knownRegion(view.size, region, id)),
    coastlines: true,
    // The later stages of a people are not in the world yet.
    bands: true,
    homes,
    scouts: scoutsOf(view),
    settlements: [],
    river: [],
    roads: [],
    roadLinks: withStreets(view.size, linksOf(view), homes),
    wheel: knowsWheel(view),
    places: [],
  };
}

const knowsWheel = ({ civilisation }: PlayerView): boolean =>
  civilisation.technologies.includes('the_wheel');

/**
 * The map of what a people knows, kept up to date. Whatever looks the same stays the same object, so
 * that the drawings find what changed at once and draw only that again.
 */
export class KnownMap {
  readonly #name: string;
  #view: PlayerView;
  #map: SampleMap;

  constructor(view: PlayerView, name: string) {
    this.#name = name;
    this.#view = view;
    this.#map = knownMap(view, name);
  }

  get map(): SampleMap {
    return this.#map;
  }

  /** Takes in the next view. Gives the new map, or undefined when nothing on it looks different. */
  update(view: PlayerView): SampleMap | undefined {
    const before = this.#view;
    const old = this.#map;
    this.#view = view;
    const regions = [...old.regions];
    const changed: number[] = [];
    if (view.regions !== before.regions) {
      view.regions.forEach((region, id) => {
        if (region === before.regions[id]) return;
        const next = knownRegion(view.size, region, id);
        if (sameData(next, regions[id])) return;
        regions[id] = next;
        changed.push(id);
      });
    }
    const homes =
      view.settlements === before.settlements
        ? old.homes
        : keepSame(old.homes, homesOf(view, this.#name));
    const links = withStreets(view.size, linksOf(view), homes);
    const roadLinks = sameData(links, old.roadLinks) ? old.roadLinks : links;
    const scouts = sameData(view.movers, before.movers) ? old.scouts : scoutsOf(view);
    const wheel = knowsWheel(view);
    const sameRoads = roadLinks === old.roadLinks && wheel === old.wheel;
    if (changed.length === 0 && homes === old.homes && sameRoads && scouts === old.scouts)
      return undefined;
    this.#map = {
      ...old,
      regions: changed.length > 0 ? regions : old.regions,
      homes,
      ...(scouts && { scouts }),
      ...(roadLinks && { roadLinks }),
      wheel,
    };
    if (!changed.some((id) => changesRivers(old, this.#map, id))) keepRivers(old, this.#map);
    return this.#map;
  }
}

/** Whether a region that changed can change how rivers run, in it or beside it. */
function changesRivers(old: SampleMap, map: SampleMap, id: number): boolean {
  const region = map.regions[id];
  if (!region || looksSame(region, old.regions[id])) return false;
  return [region, old.regions[id], ...regionsAround(map, region.cell)].some(
    (each) => (each?.rivers ?? []).length > 0,
  );
}

/** The finished roads, and those that people are laying, sorted by id. Paving comes later. */
function linksOf({ size, roads, settlements }: PlayerView): RoadLink[] {
  const links = new Map<number, RoadLink>(
    roads.map(({ id, from, to }) => [
      id,
      { id, from: idToCell(size, from), to: idToCell(size, to) },
    ]),
  );
  for (const { road } of settlements) {
    road?.way.slice(1).forEach((end, i) => {
      const { id, from, to } = roadBetween({ size }, road.way[i] ?? end, end);
      if (links.has(id)) return;
      const done = i === road.laid ? road.work / DESIGN.defaults.roads.workPerRegion : 0;
      links.set(id, { id, from: idToCell(size, from), to: idToCell(size, to), done });
    });
  }
  return [...links.values()].sort((a, b) => a.id - b.id);
}

const scoutsOf = ({ size, movers }: PlayerView): MapScout[] =>
  movers.map((mover) => ({
    ...{ id: mover.id, home: mover.home },
    ...(mover.kind === 'settlers' && { people: Math.floor(toNumber(mover.people)) }),
    ...{ from: idToCell(size, mover.region), to: idToCell(size, mover.to) },
    ...{ left: mover.left / TICKS_PER_DAY, arrives: mover.arrives / TICKS_PER_DAY },
  }));

function homesOf({ size, settlements }: PlayerView, people: string): MapHome[] {
  return settlements.flatMap(
    (
      { id, name, civ, tier, people: count, away, regions, buildings: finished, sites, jobs },
      i,
    ): MapHome[] => {
      const [middle, ...later] = regions;
      if (middle === undefined || civ === null) return [];
      const { buildings, underway } = beginOrder(finished, sites);
      const empty = emptyRegions({ regions, people: count }, DESIGN).length;
      const more = later.map((region, k) => ({
        cell: idToCell(size, region),
        after: goesOnAfter(buildings, k),
      }));
      const home: MapHome = {
        id,
        name: name || people,
        civ,
        tier,
        people: Math.floor(toNumber(count)),
        ...(away > 0 && { away }),
        cell: idToCell(size, middle),
        regions: regions.length,
        ...(more.length > 0 && { more }),
        ...(empty > 0 && { empty }),
        first: i === 0,
        buildings,
        ...(underway && { underway }),
        jobs,
      };
      return [home];
    },
  );
}

/** The old list when nothing in it changed, and else the new one with the old rows that did not. */
function keepSame(old: readonly MapHome[], homes: readonly MapHome[]): readonly MapHome[] {
  const byId = new Map(old.map((home) => [home.id, home]));
  const next = homes.map((home) => {
    const before = byId.get(home.id);
    if (!before) return home;
    const kept = carryOn(before, home);
    return sameData(before, kept) ? before : kept;
  });
  return next.length === old.length && next.every((home, i) => home === old[i]) ? old : next;
}

function knownRegion(size: GridSize, region: RegionView | null, id: number): SampleRegion {
  if (!region) return { cell: idToCell(size, id), owner: undefined, fog: 'hidden' };
  return drawnRegion(region);
}

function drawnRegion({ land, now }: RegionView): SampleRegion {
  const wood = now?.deposits.find(({ resource }) => resource === 'wood');
  return {
    ...drawnLand(land),
    // A forest that was cleared for farms has no size left.
    ...(wood && { wood: wood.size > 0 ? wood.left / wood.size : 0 }),
    ...(now?.hardship && { hard: now.hardship }),
    owner: now?.owner ?? undefined,
    fog: now ? 'clear' : 'dimmed',
  };
}

/** What the map draws of a region's land: its grounds, its rivers and how warm it is. */
export function drawnLand(land: Land): Omit<SampleRegion, 'owner' | 'fog'> {
  const [main, ...others] = land.mix;
  return {
    cell: { col: land.col, row: land.row },
    ...(main && { terrain: DRAWN[main.terrain] }),
    patches: others.map(({ terrain, share }) => ({
      terrain: DRAWN[terrain],
      share: share / SCALE,
    })),
    rivers: land.rivers,
    climate: land.temperature,
  };
}
