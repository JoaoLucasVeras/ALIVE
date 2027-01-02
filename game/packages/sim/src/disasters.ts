import type { Defaults, GameData, Resource } from '@alive/data';
import * as rng from '@alive/data/rng';
import { distance, idToCell, neighbourIds } from '@alive/hex';
import { isWater } from '@alive/mapgen';
import type { Fx } from './fx.ts';
import { add, div, fx, SCALE } from './fx.ts';
import type { Region } from './region.ts';
import type { World } from './world.ts';

export const DISASTERS = ['drought', 'flood'] as const;
export type DisasterKind = (typeof DISASTERS)[number];

/** A drought or a flood, from the year it is settled until its land can be hit again. */
export interface Disaster {
  id: number;
  kind: DisasterKind;
  /** The land it hits, sorted. */
  regions: number[];
  /** The day it strikes. */
  starts: number;
  /** The first day on which it is over. */
  ends: number;
}

/** The land of a drought is round, give or take this many thousandths of a step. */
const UNEVEN = 1200;
/** People walk so far for food, so land this near to what was hit has its quiet years too. */
const MARGIN = 2;

type Rules = { defaults: Pick<Defaults, 'time' | 'disasters'> };

/** What people can tell of a region in a hard time: while it comes, while it lasts and just after. */
export type Hardship = Pick<Disaster, 'kind' | 'starts' | 'ends'>;

/**
 * Settles where and when droughts and floods of one year strike. Nobody in the world knows of them until
 * the warning. They come from luck of their own, so the same world always has the same ones. `newYear` is
 * the first day of that year.
 */
export function planDisasters(world: World, newYear: number, { defaults }: Rules): void {
  const { daysPerYear } = defaults.time;
  const { disasters } = defaults;
  const rested = newYear - disasters.restYears * daysPerYear;
  world.events = world.events.filter(({ ends }) => ends > rested);
  if (newYear < disasters.quietYears * daysPerYear) return;
  const luck = world.rng.events;
  const spared = new Set(world.events.flatMap(({ regions }) => withMargin(world, regions)));
  for (const kind of DISASTERS) {
    const rules = disasters[kind];
    const fits = (region: Region): boolean =>
      !isWater(region) && (kind === 'drought' || region.rivers.length > 0);
    const land = world.regions.filter(fits);
    // How many it takes to hit so much land in a year, in thousandths.
    const wanted = Math.trunc((land.length * rules.percentPerYear) / (100 * rules.regions));
    const count = Math.trunc(wanted / SCALE) + (rng.chance(luck, (wanted % SCALE) as Fx) ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const open = land.filter(({ id }) => !spared.has(id));
      if (open.length === 0) break;
      const middle = rng.pick(luck, open).id;
      const regions =
        kind === 'drought'
          ? around(world, middle, open, rules.regions)
          : along(world, middle, open, rules.regions);
      const late = rng.int(luck, rules.lastDay - rules.firstDay + 1);
      const starts = newYear + rules.firstDay + late;
      const id = (world.events.at(-1)?.id ?? -1) + 1;
      world.events.push({ id, kind, regions, starts, ends: starts + rules.days });
      for (const region of withMargin(world, regions)) spared.add(region);
    }
  }
}

/** Some land and all that lies within a few steps of it. */
function withMargin({ size }: World, regions: readonly number[]): number[] {
  const all = new Set(regions);
  let edge = [...regions];
  for (let steps = 0; steps < MARGIN; steps++) {
    edge = edge.flatMap((id) => neighbourIds(size, id)).filter((id) => !all.has(id));
    for (const id of edge) all.add(id);
  }
  return [...all];
}

/** The open land around a region, in one piece with an uneven edge. */
function around(world: World, middle: number, open: readonly Region[], most: number): number[] {
  const from = idToCell(world.size, middle);
  // Nobody has to look farther than this, as a round piece of land is far smaller.
  const far = open
    .map((region) => ({ id: region.id, steps: distance(from, region) }))
    .filter(({ steps }) => steps * steps <= most)
    .map(({ id, steps }): [number, number] => [
      id,
      steps * SCALE + rng.int(world.rng.events, UNEVEN),
    ]);
  const left = new Map(far);
  left.delete(middle);
  const found = [middle];
  const edge = new Set<number>();
  for (let last = middle; found.length < most;) {
    for (const id of neighbourIds(world.size, last)) if (left.has(id)) edge.add(id);
    const [next] = [...edge].sort((a, b) => (left.get(a) ?? 0) - (left.get(b) ?? 0) || a - b);
    if (next === undefined) break;
    edge.delete(next);
    left.delete(next);
    found.push(next);
    last = next;
  }
  return found.sort((a, b) => a - b);
}

/** Land that follows the river from a region, both ways. */
function along(world: World, start: number, open: readonly Region[], most: number): number[] {
  const beside = new Set(open.map(({ id }) => id));
  const found = [start];
  beside.delete(start);
  for (let i = 0; i < found.length && found.length < most; i++) {
    for (const id of neighbourIds(world.size, found[i] ?? start)) {
      if (found.length < most && beside.delete(id)) found.push(id);
    }
  }
  return found.sort((a, b) => a - b);
}

/** How much of the usual food each region gives today. Land that is not in it gives all. */
export function foodLeftOn(
  { events }: Pick<World, 'events'>,
  day: number,
  { defaults }: Rules,
): ReadonlyMap<number, Fx> {
  const left = new Map<number, Fx>();
  for (const { kind, regions, starts, ends } of events) {
    if (day < starts || day >= ends) continue;
    for (const id of regions) left.set(id, defaults.disasters[kind].foodMultiplier);
  }
  return left;
}

/** How much of the usual food some land gives together, where each part of it gives as much. */
export function shareOf(regions: readonly number[], left: ReadonlyMap<number, Fx>): Fx {
  if (left.size === 0 || regions.length === 0) return fx(1);
  const all = regions.reduce<Fx>((sum, id) => add(sum, left.get(id) ?? fx(1)), fx(0));
  return div(all, fx(regions.length));
}

/** The land near a place where a food is found. Only food gets less, so for anything else it is none. */
export function whereFound(
  { regions }: Pick<World, 'regions'>,
  land: readonly number[],
  { id: resource, food }: Pick<Resource, 'id' | 'food'>,
): number[] {
  return food === null ? [] : land.filter((id) => regions[id]?.resources.includes(resource));
}

/** The land where the water of a flood has gone today. It leaves its soil. */
export function leftByWater({ events }: Pick<World, 'events'>, day: number): number[] {
  return events.flatMap(({ kind, regions, ends }) =>
    kind === 'flood' && ends === day ? regions : [],
  );
}

/**
 * What can be seen on the land today, by region: from the warning until the land is as before. The soil that a
 * flood leaves shows the longest.
 */
export function hardshipsOn(
  { events }: Pick<World, 'events'>,
  day: number,
  { defaults }: { defaults: Pick<GameData['defaults'], 'disasters'> },
): ReadonlyMap<number, Hardship> {
  const { warningDays, floodSoil } = defaults.disasters;
  const seen = new Map<number, Hardship>();
  for (const { kind, regions, starts, ends } of events) {
    const shows = kind === 'flood' ? floodSoil.days : warningDays;
    if (day < starts - warningDays || day >= ends + shows) continue;
    for (const id of regions) seen.set(id, { kind, starts, ends });
  }
  return seen;
}
