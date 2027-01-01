import type { GameData, Resource } from '@alive/data';
import type { Civilisation } from '../civilisation.ts';
import { canFind, depositsIn, kindsByResource, regrowth } from '../deposit.ts';
import type { Fx } from '../fx.ts';
import { add, div, fx, max, min, mul } from '../fx.ts';
import { yieldOn } from '../gathering.ts';
import { workersOf } from '../population.ts';
import { dayOf, isWinter } from '../season.ts';
import type { Settlement } from '../settlement.ts';
import type { Room } from '../storage.ts';
import { homesByStore, POTTERY, roomOf } from '../storage.ts';
import { amountOf } from '../store.ts';
import { workedLand } from '../worked-land.ts';
import type { World } from '../world.ts';
import type { Habits } from './way-of-life.ts';
import { woodLimit } from './way-of-life.ts';

/** Something people can gather here. */
export interface Source {
  resource: Resource;
  /** What one worker brings today, with the tools there are. */
  each: Fx;
  /** What the land gives today at most. Null when it never runs out. */
  most: Fx | null;
}

/** What a place knows of itself this morning. Where places share a store, this is the part of one. */
export interface Look {
  home: Settlement;
  habits: Habits;
  known: ReadonlySet<string>;
  workers: number;
  /** How fast everybody works. */
  rate: Fx;
  held: (good: string) => Fx;
  room: Room;
  sources: Source[];
  food: {
    sources: Source[];
    eaten: Fx;
    /** What goes bad in a day. */
    spoiled: Fx;
    held: Fx;
    /** What today's workers bring in, before any change. */
    coming: Fx;
  };
  /** Days until winter is over. 0 outside winter. */
  winterLeft: number;
}

/** Reads the world for one place, and only what its people can know. */
export function look(world: World, people: Civilisation, home: Settlement, data: GameData): Look {
  const store = world.stores.find(({ id }) => id === home.store);
  const sharing = homesByStore(world).get(home.store ?? -1) ?? [home];
  const all = sharing.reduce((sum, place) => add(sum, place.people), fx(0));
  const part = (amount: Fx): Fx =>
    sharing.length > 1 && all > 0 ? div(mul(amount, home.people), all) : amount;
  const held = (good: string): Fx => (store ? part(amountOf(store, good)) : fx(0));
  const wholeRoom = roomOf(world, sharing, data);
  const day = dayOf(world);
  const sources = sourcesOf(world, people, home, data);
  const foods = [...data.resources, ...data.goods].filter((row) => row.food !== null);
  const slower = people.technologies.includes(POTTERY)
    ? data.defaults.storage.potterySpoilageMultiplier
    : fx(1);
  const bad = (amount: Fx, percent: Fx | null): Fx =>
    div(mul(mul(amount, percent ?? fx(0)), slower), fx(100));
  const sum = (amounts: Fx[]): Fx => amounts.reduce((a, b) => add(a, b), fx(0));
  const working = new Map(
    home.jobs.flatMap((job) => (job.kind === 'gather' ? [[job.resource, job.workers]] : [])),
  );
  const food = sources.filter(({ resource }) => resource.food !== null);
  const { daysPerYear } = data.defaults.time;
  return {
    home,
    habits: people.habits,
    known: new Set(people.technologies),
    workers: workersOf(home, data),
    rate: home.workRate,
    held,
    room: (good) => part(wholeRoom(good)),
    sources,
    food: {
      sources: food,
      eaten: mul(home.people, data.defaults.people.foodPerDay),
      spoiled: sum(foods.map((row) => bad(held(row.id), row.spoilsPercentPerDay))),
      held: sum(foods.map(({ id }) => held(id))),
      coming: sum(
        food.map(({ resource, each, most }) => {
          const wanted = mul(each, fx(working.get(resource.id) ?? 0));
          return most === null ? wanted : min(wanted, most);
        }),
      ),
    },
    winterLeft: isWinter(day, data) ? daysPerYear - (day % daysPerYear) : 0,
  };
}

/** Everything that can be gathered near a place, the best yield first. */
function sourcesOf(world: World, people: Civilisation, home: Settlement, data: GameData): Source[] {
  const day = dayOf(world);
  const land = workedLand(world, home, data);
  const lying = new Set(land.flatMap((id) => world.regions[id]?.resources ?? []));
  const deposits = land.flatMap((id) => depositsIn(world, id));
  const kinds = kindsByResource(data);
  const sources = data.resources.flatMap((resource): Source[] => {
    const { id, technology } = resource;
    const usual = yieldOn(day, resource, data);
    const knows = technology === null || people.technologies.includes(technology);
    if (usual === null || !knows || !lying.has(id) || !canFind(people, id, data)) return [];
    const each = mul(usual, home.workRate);
    const kind = kinds.get(id);
    if (!kind) return [{ resource, each, most: null }];
    const here = deposits.filter((row) => row.resource === id);
    let most = here.reduce((sum, { left }) => add(sum, left), fx(0));
    if (id === 'wood') {
      const size = here.reduce((sum, row) => add(sum, row.size), fx(0));
      const slower = isWinter(day, data) ? data.defaults.winter.regrowthMultiplier : fx(1);
      const limit = woodLimit(people.habits, mul(regrowth(size, kind), slower));
      if (limit !== null) most = min(most, limit);
    }
    return [{ resource, each, most: max(most, fx(0)) }];
  });
  return sources.sort((a, b) => b.each - a.each || (a.resource.id < b.resource.id ? -1 : 1));
}
