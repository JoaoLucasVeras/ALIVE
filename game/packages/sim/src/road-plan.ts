import type { GameData } from '@alive/data';
import { look } from './ai/look.ts';
import type { Fx } from './fx.ts';
import { add, fx, min, mul, sub } from './fx.ts';
import { lacksFood, placesOf } from './places.ts';
import { FOG } from './region.ts';
import { buildRoad, roadBetween, roadNetworks } from './roads.ts';
import { strengthsOf } from './roles.ts';
import type { Settlement } from './settlement.ts';
import { amountOf, takeOut } from './store.ts';
import { foodDaysIn } from './tiers.ts';
import { waysFrom, wayTo } from './walking.ts';
import type { World } from './world.ts';

/** A road that the people of a place are laying to another place of theirs. */
export interface RoadPlan {
  /** The place at its other end. */
  to: number;
  /** The regions it runs through, from the first to the last. */
  way: number[];
  /** How many regions of it are finished, and the work done on the next. */
  laid: number;
  work: Fx;
}

/** How long a road may get, in days on foot. Longer than any way that settlers take. */
const LONGEST = 60;

/**
 * Joins the places of a people to its first home, one at a time: the one founded first that no road
 * reaches yet and that has enough food. The nearest place that is joined already lays the road. What
 * was begun goes on, unless one of its ends is gone.
 */
export function planRoads(world: World, civ: number, data: GameData): void {
  const places = placesOf(world, civ);
  for (const home of places) {
    if (home.road && !places.some(({ id }) => id === home.road?.to)) home.road = null;
  }
  const [seat] = places;
  const people = world.civilisations[civ];
  if (!people || !seat || places.length < 2 || places.some(({ road }) => road)) return;
  const network = roadNetworks(world);
  const netOf = ({ regions }: Settlement): number => network(regions[0] ?? -1);
  const joined = places.filter((home) => netOf(home) === netOf(seat));
  const { foodDaysFirst } = data.defaults.roads;
  for (const home of places) {
    if (joined.includes(home) || lacksFood(home)) continue;
    if (foodDaysIn(world, home, data) < fx(foodDaysFirst)) continue;
    // What the settlers brought does not count alone: the place has to feed itself.
    const { food } = look(world, people, home, data);
    if (food.coming < food.eaten) continue;
    const [end = -1] = home.regions;
    const ownedByOthers = (id: number): boolean => {
      const { owner = null, fog = [] } = world.regions[id] ?? {};
      return fog[civ] === FOG.visible && owner !== null && owner !== civ;
    };
    const ways = waysFrom(world, civ, end, LONGEST, data, ownedByOthers);
    const [from] = joined
      .flatMap((other) => {
        const days = ways.get(other.regions[0] ?? -1)?.days;
        return days === undefined ? [] : [{ other, days }];
      })
      .sort((a, b) => a.days - b.days || a.other.id - b.other.id);
    const way = from && wayTo(ways, from.other.regions[0] ?? -1)?.reverse();
    if (!from || !way) continue;
    from.other.road = { to: home.id, way: between(way, from.other, home), laid: 0, work: fx(0) };
    return;
  }
}

/** The regions of one place are joined already, so a road goes from its last one there. */
function between(way: readonly number[], from: Settlement, to: Settlement): number[] {
  const inside = way.map((id) => from.regions.includes(id));
  const first = Math.max(0, inside.lastIndexOf(true));
  const last = way.findIndex((id, i) => i > first && to.regions.includes(id));
  return way.slice(first, last < 0 ? undefined : last + 1);
}

/**
 * People at work on a road lay it region by region. The stone for a region is taken when its work
 * begins. Once the last one is done, both places share one store.
 */
export function layRoads(world: World, data: GameData): void {
  const { stonePerRegion, workPerRegion } = data.defaults.roads;
  for (const home of world.settlements) {
    const { road } = home;
    const store = world.stores.find(({ id }) => id === home.store);
    const workers = home.jobs.reduce((n, job) => n + (job.kind === 'road' ? job.workers : 0), 0);
    if (!road || !store || workers === 0) continue;
    let left = mul(fx(workers), mul(home.workRate, strengthsOf(home, data).building));
    while (left > 0 && home.road) {
      const [from, to] = [road.way[road.laid], road.way[road.laid + 1]];
      if (from === undefined || to === undefined) {
        home.road = null;
        break;
      }
      const { id } = roadBetween(world, from, to);
      if (world.roads.some((other) => other.id === id)) {
        // An older road goes this way already.
        road.laid += 1;
        continue;
      }
      if (road.work === 0) {
        if (amountOf(store, 'stone') < stonePerRegion) break;
        takeOut(store, 'stone', stonePerRegion);
      }
      const done = min(left, sub(workPerRegion, road.work));
      road.work = add(road.work, done);
      left = sub(left, done);
      if (road.work < workPerRegion) break;
      buildRoad(world, from, to);
      road.laid += 1;
      road.work = fx(0);
      if (road.laid >= road.way.length - 1) home.road = null;
    }
  }
}
