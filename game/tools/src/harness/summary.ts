import type { GameData } from '@alive/data';
import type { WorldSettings } from '@alive/sim';
import { MILESTONES } from './milestones.ts';
import type { GameRecord } from './play-game.ts';
import type { Hold, PeopleRecord } from './watch-people.ts';
import { HOLDS } from './watch-people.ts';

/** What was asked of the harness. Every game is the same but for its seed. */
export interface Run {
  settings: Omit<WorldSettings, 'seed'>;
  years: number;
  /** What every people chose, in words. */
  choices: string;
}

/** The middle of some values, the lowest and highest, and between which the middle eight of ten lie. */
export interface Spread {
  least: number;
  low: number;
  middle: number;
  high: number;
  most: number;
}

/** One people in one game, to find it again. */
export interface Found {
  seed: number;
  civ: number;
  value: number;
}

export interface Summary {
  games: number;
  peoples: number;
  faults: { seed: number; day: number; fault: string }[];
  /** The day of each milestone, among those who reached it. Null when nobody did. */
  milestones: {
    id: string;
    name: string;
    waitsFor?: string;
    reached: number;
    days: Spread | null;
  }[];
  technologies: { id: string; name: string; reached: number; days: Spread | null }[];
  years: {
    year: number;
    people: Spread;
    foodDays: Spread;
    /** Peoples that were hungry on at least one day. */
    hungry: number;
    died: number;
    /** The part of all days on which each thing held a people back, from 0 to 1. */
    held: Record<Hold, number>;
  }[];
  /** Peoples that were ever hungry. */
  hungry: number;
  died: number;
  /** For each good, the part of all days on which something planned still missed it. The most first. */
  missing: { id: string; name: string; share: number; peoples: number }[];
  /** For each kind of workplace, the part of its days nobody worked there. The most first. */
  idle: { id: string; name: string; share: number; peoples: number }[];
  /** For each role of a first place, how many people there are at the end. The most first. */
  roles: { id: string; name: string; peoples: number; people: Spread }[];
  /** How long the longest time without anything new was, in days. */
  stall: Spread | null;
  /** The peoples furthest from the others. */
  unusual: { what: string; unit: 'day' | 'people' | 'days'; found: Found }[];
}

/** Of an even number of values the lower one of the two in the middle, so it is always a real one. */
export function spreadOf(values: readonly number[]): Spread | null {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (part: number): number => sorted[Math.floor((sorted.length - 1) * part)] ?? 0;
  if (sorted.length === 0) return null;
  return { least: at(0), low: at(0.1), middle: at(0.5), high: at(0.9), most: at(1) };
}

const NOTHING: Spread = { least: 0, low: 0, middle: 0, high: 0, most: 0 };
const sum = (values: readonly number[]): number => values.reduce((all, value) => all + value, 0);

/** Puts many games together. The same games always give the same summary, in any order. */
export function summarise(games: readonly GameRecord[], data: GameData): Summary {
  const inOrder = [...games].sort((a, b) => a.seed - b.seed);
  const all = inOrder.flatMap(({ seed, peoples }) => peoples.map((people) => ({ seed, people })));
  const records = all.map(({ people }) => people);
  const daysOf = (pick: (people: PeopleRecord) => number | null | undefined): number[] =>
    records.flatMap((people) => pick(people) ?? []);
  const arrival = (days: number[]) => ({ reached: days.length, days: spreadOf(days) });
  const offered = data.technologies.filter((row) => row.offered && row.id !== 'flint_knapping');
  const years = Math.max(0, ...records.map((people) => people.years.length));
  const days = sum(inOrder.map((game) => game.days * game.peoples.length));
  const wasHungry = (people: PeopleRecord): boolean => people.years.some((y) => y.held.hungry > 0);

  return {
    games: games.length,
    peoples: records.length,
    faults: inOrder.flatMap(({ seed, days: day, fault }) => (fault ? { seed, day, fault } : [])),
    milestones: MILESTONES.map(({ id, name, waitsFor }) => ({
      ...{ id, name, ...(waitsFor !== undefined && { waitsFor }) },
      ...arrival(daysOf(({ milestones }) => milestones[id])),
    })),
    technologies: offered
      .map(({ id, name }) => ({ id, name, ...arrival(daysOf(({ learned }) => learned[id])) }))
      .sort((a, b) => (a.days?.middle ?? Infinity) - (b.days?.middle ?? Infinity)),
    years: Array.from({ length: years }, (_, i) => {
      const rows = records.flatMap((people) => people.years[i] ?? []);
      const counted = rows.length * data.defaults.time.daysPerYear;
      return {
        year: i + 1,
        people: spreadOf(rows.map((row) => row.people)) ?? NOTHING,
        foodDays: spreadOf(rows.map((row) => row.foodDays)) ?? NOTHING,
        hungry: rows.filter((row) => row.held.hungry > 0).length,
        died: sum(rows.map((row) => row.died)),
        held: Object.fromEntries(
          HOLDS.map((hold) => [hold, sum(rows.map((row) => row.held[hold])) / counted]),
        ) as Record<Hold, number>,
      };
    }),
    hungry: records.filter(wasHungry).length,
    died: sum(records.flatMap((people) => people.years.map((row) => row.died))),
    missing: [...data.resources, ...data.goods]
      .map(({ id, name }) => {
        const found = daysOf(({ missing }) => missing[id]);
        return { id, name, share: sum(found) / days, peoples: found.length };
      })
      .filter(({ peoples }) => peoples > 0)
      .sort((a, b) => b.share - a.share),
    idle: data.buildings
      .map(({ id, name }) => {
        const found = records.flatMap(({ workplaces }) => workplaces[id] ?? []);
        const stood = sum(found.map((row) => row.days));
        const share = stood > 0 ? sum(found.map((row) => row.idle)) / stood : 0;
        return { id, name, share, peoples: found.length };
      })
      .filter(({ peoples }) => peoples > 0)
      .sort((a, b) => b.share - a.share),
    roles: data.roles
      .flatMap(({ id, name }) => {
        const sizes = records
          .filter(({ roles }) => roles[0] === id)
          .map((people) => people.years.at(-1)?.people ?? 0);
        const people = spreadOf(sizes);
        return people ? [{ id, name, peoples: sizes.length, people }] : [];
      })
      .sort((a, b) => b.people.middle - a.people.middle),
    stall: spreadOf(records.map(({ stall }) => stall.to - stall.from)),
    unusual: unusual(all),
  };
}

function unusual(all: readonly { seed: number; people: PeopleRecord }[]): Summary['unusual'] {
  const most = (
    what: string,
    unit: 'day' | 'people' | 'days',
    value: (people: PeopleRecord) => number | null | undefined,
    sign: 1 | -1 = 1,
  ): Summary['unusual'] => {
    const found = all
      .flatMap(({ seed, people }) => {
        const it = value(people);
        return it == null ? [] : [{ seed, civ: people.civ, value: it }];
      })
      .sort((a, b) => (b.value - a.value) * sign || a.seed - b.seed || a.civ - b.civ)[0];
    return found ? [{ what, unit, found }] : [];
  };
  const hungryDays = (people: PeopleRecord): number | null =>
    sum(people.years.map(({ held }) => held.hungry)) || null;
  const lost = (people: PeopleRecord): number | null =>
    sum(people.years.map(({ died }) => died)) || null;
  return [
    ...most('The first village', 'day', ({ milestones }) => milestones.village, -1),
    ...most('The last village', 'day', ({ milestones }) => milestones.village),
    ...most('The most people at the end', 'people', ({ years }) => years.at(-1)?.people),
    ...most('The fewest people at the end', 'people', ({ years }) => years.at(-1)?.people, -1),
    ...most('The most hungry days', 'days', hungryDays),
    ...most('The most people lost to hunger', 'people', lost),
  ];
}
