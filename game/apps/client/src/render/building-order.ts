import type { Settlement } from '@alive/sim';
import { fx, toNumber } from '@alive/data/fx';
import { DESIGN } from '../session/design-data.ts';
import { sameData } from '../session/same-data.ts';
import type { MapHome, Underway } from './sample-map.ts';

type Buildings = Pick<MapHome, 'buildings' | 'underway'>;

/** Days of one person's work for each building. */
const DAYS = new Map(DESIGN.buildings.map(({ id, days }) => [id, toNumber(days)]));

const shareOf = ({ building, work }: Settlement['sites'][number]): number =>
  Math.min(1, toNumber(work) / (DAYS.get(building) ?? 1));

const listOf = (buildings: readonly string[], underway: Underway[]): Buildings => ({
  buildings,
  ...(underway.length > 0 && { underway }),
});

/** What stands in a place, and then what people have begun to build. Plans are left out. */
export function beginOrder(finished: readonly string[], sites: Settlement['sites']): Buildings {
  const begun = sites.filter(({ work }) => work > fx(0));
  return listOf(
    [...finished, ...begun.map(({ building }) => building)],
    begun.map((site, i) => ({ at: finished.length + i, done: shareOf(site) })),
  );
}

/**
 * Keeps the order of the day before. A building that was begun later can be finished earlier, and
 * then it would change places with the other one. Here each keeps its own place, so nothing moves.
 */
export function carryOn(before: MapHome, now: MapHome): MapHome {
  const { buildings: list, underway = [], ...rest } = now;
  const finished = list.slice(0, list.length - underway.length);
  const order = [...before.buildings];
  const wasUnderway = before.underway ?? [];
  const open = new Set(wasUnderway.map(({ at }) => at));
  const stood = order.filter((_, at) => !open.has(at));
  // What stood there has to stand there still. Otherwise this is another list.
  const sorted = (list: readonly string[]): string[] => [...list].sort();
  if (!sameData(sorted(finished.slice(0, stood.length)), sorted(stood))) return now;

  const placeFor = (building: string): number => {
    const at = [...open].find((each) => order[each] === building) ?? order.push(building) - 1;
    open.delete(at);
    return at;
  };
  for (const building of finished.slice(stood.length)) placeFor(building);
  const still = underway.map(({ at, done }) => ({ at: placeFor(list[at] ?? ''), done }));
  // Somebody gave up a building that was begun.
  if (open.size > 0) return now;
  const buildings = sameData(order, before.buildings) ? before.buildings : order;
  still.sort((a, b) => a.at - b.at);
  const same = sameData(still, wasUnderway) ? before.underway : still;
  return { ...rest, buildings, ...(same && same.length > 0 && { underway: same }) };
}
