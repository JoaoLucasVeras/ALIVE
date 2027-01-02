import type { GameData } from '@alive/data';
import { neighbourIds } from '@alive/hex';
import { isWater, mainTerrain } from '@alive/mapgen';
import { FOG } from './region.ts';
import type { World } from './world.ts';

type Rules = { defaults: Pick<GameData['defaults'], 'scouts'> };
type Lands = Pick<World, 'size' | 'regions'>;

/** The quickest ways from one region: the days to each other one, and the region before it. */
export type Ways = ReadonlyMap<number, { days: number; before: number }>;

/** How long it takes to walk into a region. */
export function daysInto({ regions }: Lands, id: number, { defaults }: Rules): number {
  const land = regions[id];
  const { daysPerRegion, daysPerMountain } = defaults.scouts;
  return land && mainTerrain(land) === 'mountain' ? daysPerMountain : daysPerRegion;
}

/** Only over dry land that its people know, and never through what `isClosed`. Of equal ways the one over lower ids. */
export function waysFrom(
  world: Lands,
  civ: number,
  from: number,
  most: number,
  data: Rules,
  isClosed: (region: number) => boolean = () => false,
): Ways {
  const ways = new Map([[from, { days: 0, before: from }]]);
  // Days are small whole numbers, so those who wait stand in one list for each day.
  const waiting: number[][] = [[from]];
  for (let day = 0; day <= most; day++) {
    for (const id of (waiting[day] ?? []).sort((a, b) => a - b)) {
      if (ways.get(id)?.days !== day) continue;
      for (const next of neighbourIds(world.size, id)) {
        const land = world.regions[next];
        if (!land || isClosed(next) || land.fog[civ] === FOG.unknown || isWater(land)) continue;
        const days = day + daysInto(world, next, data);
        if (days > most || days >= (ways.get(next)?.days ?? Infinity)) continue;
        ways.set(next, { days, before: id });
        (waiting[days] ??= []).push(next);
      }
    }
  }
  return ways;
}

/** The regions on a way, from where it begins to its end. Undefined when nothing leads there. */
export function wayTo(ways: Ways, to: number): number[] | undefined {
  const way = [to];
  for (let step = ways.get(to); step; step = ways.get(step.before)) {
    if (step.before === way[0]) return way;
    way.unshift(step.before);
  }
  return undefined;
}
