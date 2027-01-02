import type { GameData } from '@alive/data';
import { distance, idToCell, isInside, cellToId, neighbourIds, spiral } from '@alive/hex';
import { isWater, mainTerrain } from '@alive/mapgen';
import type { Mover } from './mover.ts';
import { createScout } from './mover.ts';
import { FOG } from './region.ts';
import type { Settlement } from './settlement.ts';
import { lookAround } from './sight.ts';
import { dayOf } from './season.ts';
import { TICKS_PER_DAY } from './ticks.ts';
import type { World } from './world.ts';

type Rules = { defaults: Pick<GameData['defaults'], 'scouts' | 'sight'> };
type Lands = Pick<World, 'size' | 'regions'>;

/** The quickest ways from one region: the days to each other one, and the region before it. */
type Ways = ReadonlyMap<number, { days: number; before: number }>;

/** How long it takes to walk into a region. */
function daysInto({ regions }: Lands, id: number, { defaults }: Rules): number {
  const land = regions[id];
  const { daysPerRegion, daysPerMountain } = defaults.scouts;
  return land && mainTerrain(land) === 'mountain' ? daysPerMountain : daysPerRegion;
}

/** Only over dry land that its people know, and never through `closed`. Of equal ways the one over lower ids. */
function waysFrom(
  world: Lands,
  civ: number,
  from: number,
  most: number,
  data: Rules,
  closed?: number,
): Ways {
  const ways = new Map([[from, { days: 0, before: from }]]);
  // Days are small whole numbers, so those who wait stand in one list for each day.
  const waiting: number[][] = [[from]];
  for (let day = 0; day <= most; day++) {
    for (const id of (waiting[day] ?? []).sort((a, b) => a - b)) {
      if (ways.get(id)?.days !== day) continue;
      for (const next of neighbourIds(world.size, id)) {
        const land = world.regions[next];
        if (!land || next === closed || land.fog[civ] === FOG.unknown || isWater(land)) continue;
        const days = day + daysInto(world, next, data);
        if (days > most || days >= (ways.get(next)?.days ?? Infinity)) continue;
        ways.set(next, { days, before: id });
        (waiting[days] ??= []).push(next);
      }
    }
  }
  return ways;
}

/** The regions around one that its people has never seen, sorted. */
function unseenAround({ size, regions }: Lands, civ: number, id: number, sight: number): number[] {
  return spiral(idToCell(size, id), sight)
    .filter((cell) => isInside(size, cell))
    .map((cell) => cellToId(size, cell))
    .filter((near) => regions[near]?.fog[civ] === FOG.unknown)
    .sort((a, b) => a - b);
}

/**
 * The next region for a scout: toward where they see the most new land for each day of walking, as long
 * as they can still be home in `days`. Then homeward. Undefined when they are home and nothing new is in
 * reach. Where the player ordered them `toward` a region, they look at the land on that side first.
 */
export function nextStep(
  world: Lands,
  { civ, region }: Pick<Mover, 'civ' | 'region'>,
  home: number,
  days: number,
  data: Rules,
  toward?: number,
): number | undefined {
  const there = waysFrom(world, civ, region, days, data, home);
  const back = waysFrom(world, civ, home, days + data.defaults.scouts.daysPerMountain, data);
  const homeward = (id: number): number =>
    (back.get(id)?.days ?? Infinity) + daysInto(world, home, data) - daysInto(world, id, data);
  const goals = [...there].flatMap(([id, way]) => {
    if (id === region || way.days + homeward(id) > days) return [];
    const unseen = unseenAround(world, civ, id, data.defaults.sight.scout).length;
    return unseen > 0
      ? [{ id, days: way.days, unseen, ahead: isToward(world, home, id, toward) }]
      : [];
  });
  const [best] = goals.sort(
    (a, b) =>
      Number(b.ahead) - Number(a.ahead) ||
      b.unseen * a.days - a.unseen * b.days ||
      a.days - b.days ||
      a.id - b.id,
  );
  if (!best) return region === home ? undefined : back.get(region)?.before;
  let step = best.id;
  for (let id = step; id !== region; id = there.get(id)?.before ?? region) step = id;
  return step;
}

function isToward({ size }: Lands, home: number, id: number, toward?: number): boolean {
  if (toward === undefined) return false;
  const goal = idToCell(size, toward);
  return distance(idToCell(size, id), goal) < distance(idToCell(size, home), goal);
}

/** Sends one worker of a place out. Says whether there was anything new to see in reach. */
export function sendScout(
  world: World,
  home: Settlement,
  data: Rules,
  cause: Mover['cause'] = 'need',
  toward?: number,
): boolean {
  const { civ } = home;
  const [region] = home.regions;
  if (civ === null || region === undefined) return false;
  const { tripDays } = data.defaults.scouts;
  const to = nextStep(world, { civ, region }, region, tripDays, data, toward);
  if (to === undefined) return false;
  const scout = createScout((world.movers.at(-1)?.id ?? -1) + 1, civ, region, home.id);
  const back = world.tick + tripDays * TICKS_PER_DAY;
  world.movers.push({ ...setOff(world, scout, to, data), since: dayOf(world), back, cause });
  home.away += 1;
  return true;
}

/** A scout has come to the next region, looks around and walks on. False when they are home, or have none. */
export function goOn(world: World, scout: Mover, data: Rules): boolean {
  const { civ } = scout;
  const home = world.settlements.find(({ id }) => id === scout.home);
  const [hearth] = home?.regions ?? [];
  if (!home) return false;
  if (hearth === undefined || home.people === 0) {
    home.away -= 1;
    return false;
  }
  scout.region = scout.to;
  const { scout: sight } = data.defaults.sight;
  const unseen = unseenAround(world, civ, scout.region, sight);
  scout.found = [...scout.found, ...unseen].sort((a, b) => a - b);
  lookAround(world, civ, scout.region, sight);
  const next =
    scout.region === hearth
      ? undefined
      : nextStep(world, scout, hearth, (scout.back - world.tick) / TICKS_PER_DAY, data);
  if (next === undefined) {
    home.away -= 1;
    return false;
  }
  Object.assign(scout, setOff(world, scout, next, data));
  return true;
}

const setOff = (world: World, scout: Mover, to: number, data: Rules): Mover => ({
  ...scout,
  to,
  left: world.tick,
  arrives: world.tick + daysInto(world, to, data) * TICKS_PER_DAY,
});
