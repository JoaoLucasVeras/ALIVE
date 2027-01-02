import { edgeBetween, idToCell } from '@alive/hex';
import { isWater } from '@alive/mapgen';
import type { World } from './world.ts';

/** A road between two regions that touch. A longer road is several of these. */
export interface Road {
  /** Follows from where it lies, so the same road always has the same id. */
  id: number;
  /** The region with the lower id. */
  from: number;
  to: number;
}

/** Lays a road between two land regions that touch. Nothing happens when there is one already. */
export function buildRoad(world: World, a: number, b: number): void {
  const road = roadBetween(world, a, b);
  for (const end of [a, b]) {
    const land = world.regions[end];
    if (!land || isWater(land)) throw new RangeError(`A road cannot lie in the water of ${end}`);
  }
  const at = world.roads.findIndex(({ id }) => id >= road.id);
  if (world.roads[at]?.id === road.id) return;
  world.roads.splice(at < 0 ? world.roads.length : at, 0, road);
}

/** Takes the road between two regions away. Says whether there was one. */
export function cutRoad(world: World, a: number, b: number): boolean {
  const { id } = roadBetween(world, a, b);
  const at = world.roads.findIndex((road) => road.id === id);
  if (at >= 0) world.roads.splice(at, 1);
  return at >= 0;
}

/** The road between two regions that touch, whether it is there or not. */
export function roadBetween({ size }: Pick<World, 'size'>, a: number, b: number): Road {
  const [from, to] = a < b ? [a, b] : [b, a];
  const edge = edgeBetween(idToCell(size, from), idToCell(size, to));
  if (edge === undefined) throw new RangeError(`Regions ${a} and ${b} do not touch`);
  return { id: from * 6 + edge, from, to };
}

/**
 * Which regions can be reached from each other by road. Gives a function that names the network of a
 * region: two regions with the same answer are joined. The regions of one place are always joined.
 */
export function roadNetworks({ roads, settlements }: World): (region: number) => number {
  const towards = new Map<number, number>();
  const network = (region: number): number => {
    let end = region;
    for (let next = towards.get(end); next !== undefined; next = towards.get(end)) end = next;
    // The next search from here is a single step.
    if (end !== region) towards.set(region, end);
    return end;
  };
  const join = (a: number, b: number): void => {
    const [one, other] = [network(a), network(b)];
    if (one !== other) towards.set(Math.max(one, other), Math.min(one, other));
  };
  for (const { from, to } of roads) join(from, to);
  for (const { regions } of settlements) {
    for (const region of regions) join(regions[0] ?? region, region);
  }
  return network;
}
