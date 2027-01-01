import { FOG } from './region.ts';
import type { Road } from './roads.ts';
import { roadNetworks } from './roads.ts';
import type { World } from './world.ts';

/**
 * The roads a people knows: those in land it sees today, and every road that is joined to a place of
 * its own, as far as it has ever seen the land. What others build where nobody looks stays unknown.
 */
export function knownRoads(world: World, people: number): Road[] {
  const fogOf = (region: number): number => world.regions[region]?.fog[people] ?? FOG.unknown;
  const known = world.roads.filter(
    ({ from, to }) => fogOf(from) !== FOG.unknown && fogOf(to) !== FOG.unknown,
  );
  const sees = ({ from, to }: Road): boolean =>
    fogOf(from) === FOG.visible || fogOf(to) === FOG.visible;
  if (known.every(sees)) return known;
  const network = roadNetworks(world);
  const own = new Set(
    world.settlements.flatMap(({ civ, regions }) =>
      civ === people ? regions.slice(0, 1).map(network) : [],
    ),
  );
  return known.filter((road) => sees(road) || own.has(network(road.from)));
}
