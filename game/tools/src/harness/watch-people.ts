import type { GameData } from '@alive/data';
import type { Civilisation, Settlement, World } from '@alive/sim';
import { foodDaysIn, isCrowded, roomFor, SCALE, stateIn, TIERS } from '@alive/sim';
import { MILESTONES } from './milestones.ts';

/** What can hold a people back on a day. Several can at once. */
export const HOLDS = ['hungry', 'homes', 'land', 'goods', 'nothing'] as const;
export type Hold = (typeof HOLDS)[number];

/** One year of one people. */
export interface YearRecord {
  /** 1 for the first. */
  year: number;
  /** At its end. */
  people: number;
  places: number;
  regions: number;
  /** The least days of food in any of its stores. */
  foodDays: number;
  /** Lost to hunger. */
  died: number;
  /** Days each thing held it back. */
  held: Record<Hold, number>;
}

/** A time in which a people learned nothing, and no place of it grew larger or took new land. */
export interface Stall {
  /** The last day on which something new happened, and the day of the next. */
  from: number;
  to: number;
}

export interface PeopleRecord {
  civ: number;
  /** The first day of each milestone, or null when it was not reached. */
  milestones: Record<string, number | null>;
  /** The day each technology was learned. */
  learned: Record<string, number>;
  years: YearRecord[];
  /** Days on which something planned still missed each good. */
  missing: Record<string, number>;
  /** For each kind of workplace, the days that all of them stood together, and the days nobody worked there. */
  workplaces: Record<string, { days: number; idle: number }>;
  /** What its first place is good at on the last day, the most important first. */
  roles: string[];
  /** The longest time without anything new. */
  stall: Stall;
}

const none = (): Record<Hold, number> =>
  Object.fromEntries(HOLDS.map((hold) => [hold, 0])) as Record<Hold, number>;

const addTo = (counts: Record<string, number>, key: string, more = 1): void => {
  counts[key] = (counts[key] ?? 0) + more;
};

/** Looks at one people after every day of a game, and keeps what the harness reports. Changes nothing. */
export class PeopleWatcher {
  readonly #civ: number;
  readonly #data: GameData;
  readonly #milestones: Record<string, number | null> = {};
  readonly #learned: Record<string, number> = {};
  readonly #years: YearRecord[] = [];
  readonly #missing: Record<string, number> = {};
  readonly #workplaces: PeopleRecord['workplaces'] = {};
  #roles: string[] = [];
  /** People in each place the day before. */
  #before = new Map<number, number>();
  #progress = '';
  #last = 0;
  #stall: Stall = { from: 0, to: 0 };

  constructor(civ: number, data: GameData) {
    this.#civ = civ;
    this.#data = data;
    for (const { id } of MILESTONES) this.#milestones[id] = null;
  }

  /** `day` is how many days have passed. */
  afterDay(world: World, day: number): void {
    const people = world.civilisations.find(({ id }) => id === this.#civ);
    if (!people) return;
    const homes = world.settlements.filter(({ civ }) => civ === this.#civ);
    const size = homes.reduce((sum, home) => sum + home.people, 0) / SCALE;
    for (const { id, reached } of MILESTONES) {
      if (this.#milestones[id] === null && reached({ world, people, homes, size }, this.#data)) {
        this.#milestones[id] = day;
      }
    }
    for (const id of people.technologies) this.#learned[id] ??= day;
    this.#lookForProgress(people, homes, day);
    this.#countYear(world, people, homes, size, day);
    const short = new Set(homes.flatMap(({ reasons }) => reasons.flatMap((row) => row.waitsFor)));
    for (const good of short) addTo(this.#missing, good);
    for (const home of homes) this.#countWorkplaces(home);
    this.#roles = [...(homes[0]?.roles ?? [])];
  }

  record(days: number): PeopleRecord {
    return {
      civ: this.#civ,
      milestones: this.#milestones,
      learned: this.#learned,
      years: this.#years,
      missing: this.#missing,
      workplaces: this.#workplaces,
      roles: this.#roles,
      // What goes on until the end counts too.
      stall: this.#longer({ from: this.#last, to: days }),
    };
  }

  #longer(other: Stall): Stall {
    return other.to - other.from > this.#stall.to - this.#stall.from ? other : this.#stall;
  }

  #lookForProgress({ technologies }: Civilisation, homes: readonly Settlement[], day: number) {
    const tiers = homes.reduce((sum, { tier }) => sum + TIERS.indexOf(tier), 0);
    const regions = homes.reduce((sum, home) => sum + home.regions.length, 0);
    const now = [technologies.length, tiers, regions, homes.length].join();
    if (now === this.#progress) return;
    if (this.#progress !== '') {
      this.#stall = this.#longer({ from: this.#last, to: day });
      this.#last = day;
    }
    this.#progress = now;
  }

  #countYear(
    world: World,
    people: Civilisation,
    homes: readonly Settlement[],
    size: number,
    day: number,
  ): void {
    const { daysPerYear } = this.#data.defaults.time;
    const year = Math.ceil(day / daysPerYear);
    let row = this.#years.at(-1);
    if (row?.year !== year) {
      row = { year, people: 0, places: 0, regions: 0, foodDays: Infinity, died: 0, held: none() };
      this.#years.push(row);
    }
    row.people = size;
    row.places = homes.length;
    row.regions = homes.reduce((sum, { regions }) => sum + regions.length, 0);
    const lived = homes.filter((home) => home.people > 0);
    const food = lived
      .filter(({ store }) => store !== null)
      .map((home) => foodDaysIn(world, home, this.#data) / SCALE);
    row.foodDays = Math.min(row.foodDays, ...food);
    if (row.foodDays === Infinity) row.foodDays = 0;
    for (const home of homes) {
      const lost = (this.#before.get(home.id) ?? 0) - home.people / SCALE;
      if (lost > 0 && (home.hungryDays > 0 || home.people === 0)) row.died += lost;
    }
    this.#before = new Map(homes.map((home) => [home.id, home.people / SCALE]));
    for (const hold of this.#holdsToday(world, people, lived)) row.held[hold] += 1;
  }

  #holdsToday(world: World, { research }: Civilisation, homes: readonly Settlement[]): Hold[] {
    const data = this.#data;
    const holds: Hold[] = [];
    if (homes.some(({ hungryDays }) => hungryDays > 0)) holds.push('hungry');
    if (homes.some((home) => home.people >= roomFor(home, data))) holds.push('homes');
    if (homes.some((home) => isCrowded(stateIn(world, home, data)))) holds.push('land');
    if (research.technology === null) holds.push(research.next === null ? 'nothing' : 'goods');
    return holds;
  }

  #countWorkplaces({ buildings, jobs }: Settlement): void {
    const { recipes, resources, defaults } = this.#data;
    const at = new Map<string, number>();
    for (const job of jobs) {
      const building =
        job.kind === 'craft'
          ? recipes.find(({ id }) => id === job.recipe)?.building
          : job.kind === 'gather'
            ? resources.find(({ id }) => id === job.resource)?.raisedIn?.building
            : undefined;
      if (building) at.set(building, (at.get(building) ?? 0) + job.workers);
    }
    for (const building of new Set(buildings)) {
      if (!this.#isWorkplace(building)) continue;
      const there = buildings.filter((id) => id === building).length;
      const used = Math.ceil((at.get(building) ?? 0) / defaults.crafting.workersPerBuilding);
      const row = (this.#workplaces[building] ??= { days: 0, idle: 0 });
      row.days += there;
      row.idle += Math.max(0, there - used);
    }
  }

  #isWorkplace(building: string): boolean {
    return (
      this.#data.recipes.some((row) => row.building === building) ||
      this.#data.resources.some(({ raisedIn }) => raisedIn?.building === building)
    );
  }
}
