import type { GameData } from '@alive/data';
import { neighbourIds } from '@alive/hex';
import { isWater } from '@alive/mapgen';
import type { Settlement } from './settlement.ts';
import type { World } from './world.ts';

type Rules = { defaults: Pick<GameData['defaults'], 'gathering'> };

/**
 * The regions where a place gathers, the nearest first: those it covers, and land a short walk around
 * them. Land of another people, or under another place, is not for it, and nor is land its people has
 * never seen. Nobody walks over water. It may cross land that it cannot use.
 */
export function workedLand(
  world: Pick<World, 'size' | 'regions' | 'settlements'>,
  home: Settlement,
  { defaults }: Rules,
): number[] {
  const { size, regions, settlements } = world;
  const reached = new Set(home.regions);
  let edge = [...home.regions];
  for (let steps = 0; steps < defaults.gathering.regionsAround; steps++) {
    const next: number[] = [];
    for (const id of edge.flatMap((from) => neighbourIds(size, from))) {
      const land = regions[id];
      if (reached.has(id) || !land || isWater(land)) continue;
      reached.add(id);
      next.push(id);
    }
    edge = next;
  }
  const taken = new Set(settlements.flatMap((other) => (other === home ? [] : other.regions)));
  const isFree = (id: number): boolean => {
    const { owner = null, fog = [] } = regions[id] ?? {};
    const seen = home.civ !== null && (fog[home.civ] ?? 0) > 0;
    return seen && !taken.has(id) && (owner === null || owner === home.civ);
  };
  return [...reached].filter((id) => home.regions.includes(id) || isFree(id));
}
