import type { GameData, Resource } from '@alive/data';
import { isWater } from '@alive/mapgen';
import type { Civilisation } from '../civilisation.ts';
import { canFind, depositsIn, kindsByResource, regrowth } from '../deposit.ts';
import type { DisasterKind } from '../disasters.ts';
import { foodLeftOn, shareOf, whereFound } from '../disasters.ts';
import type { Fx } from '../fx.ts';
import { add, div, fx, max, min, mul, sub } from '../fx.ts';
import { farmlandOf, fieldsOf } from '../farms.ts';
import { yieldWith } from '../gathering.ts';
import type { FocusLevel } from '../guidance.ts';
import type { Knowledge } from '../knowledge.ts';
import { knowledgeOf } from '../knowledge.ts';
import { workersOf } from '../population.ts';
import type { Strengths } from '../roles.ts';
import { strengthsOf } from '../roles.ts';
import { FOG } from '../region.ts';
import { dayOf, isWinter } from '../season.ts';
import type { Settlement } from '../settlement.ts';
import type { Room } from '../storage.ts';
import { homesByStore, roomOf } from '../storage.ts';
import { amountOf } from '../store.ts';
import { nextTierIn } from '../systems/tiers.ts';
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

/** What people can tell of a drought or flood near them. */
export interface HardTime {
  kind: DisasterKind;
  /** Days until it strikes. 0 once it is here. */
  until: number;
  /** Days it still lasts, from today or from when it strikes. */
  lasts: number;
  /** How much of its food the land near them loses meanwhile, from 0 to 1. */
  loses: Fx;
}

/** What a place knows of itself this morning. Where places share a store, this is the part of one. */
export interface Look {
  home: Settlement;
  habits: Habits;
  known: ReadonlySet<string>;
  /** What its people are learning. Only their first home sees to the goods for it. */
  research: Civilisation['research'] | null;
  /** How much they care about learning. */
  technology: FocusLevel;
  /** How much they care about new land. */
  expansion: FocusLevel;
  workers: number;
  /** How fast everybody works. */
  rate: Fx;
  /** The same for builders. */
  buildRate: Fx;
  held: (good: string) => Fx;
  room: Room;
  sources: Source[];
  /** Everything that lies near, also what people cannot gather yet. */
  lying: ReadonlySet<string>;
  /** Whether its people know of cold land. */
  seesCold: boolean;
  /** What one worker on a farm here brings on a usual day. 0 where there is no land for farms. */
  farming: Fx;
  food: {
    sources: Source[];
    eaten: Fx;
    /** What goes bad in a day. */
    spoiled: Fx;
    held: Fx;
    /** What today's workers bring in, before any change. */
    coming: Fx;
  };
  /** A drought or flood on land where it finds food, from the warning on. Null on most days. */
  hardTime: HardTime | null;
  /** Days of food it needs to become larger, once it has everything else for that. 0 otherwise. */
  foodToGrow: number;
  /** What it is good at, its most important role first. */
  gathersBest: readonly string[];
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
  const foods = [...data.resources, ...data.goods].filter((row) => row.food !== null);
  const isFood = new Set(foods.map(({ id }) => id));
  // Food is shared by people. Of everything else a small place can count on as much as a large one, as its
  // first houses cost the same.
  const partOf = (good: string, amount: Fx): Fx =>
    isFood.has(good) ? part(amount) : max(part(amount), div(amount, fx(sharing.length)));
  const held = (good: string): Fx => (store ? partOf(good, amountOf(store, good)) : fx(0));
  const wholeRoom = roomOf(world, sharing, data);
  const day = dayOf(world);
  const land = workedLand(world, home, data);
  const lying = new Set(land.flatMap((id) => world.regions[id]?.resources ?? []));
  const knowledge = knowledgeOf(people.technologies, data);
  const bad = (amount: Fx, percent: Fx | null): Fx =>
    div(mul(mul(amount, percent ?? fx(0)), knowledge.spoilage), fx(100));
  const sum = (amounts: Fx[]): Fx => amounts.reduce((a, b) => add(a, b), fx(0));
  const strengths = strengthsOf(home, data);
  const sources = sourcesOf(world, people, home, { land, lying, knowledge, strengths }, data);
  const working = new Map(
    home.jobs.flatMap((job) => (job.kind === 'gather' ? [[job.resource, job.workers]] : [])),
  );
  const food = sources.filter(({ resource }) => resource.food !== null);
  const { daysPerYear } = data.defaults.time;
  return {
    home,
    habits: people.habits,
    known: new Set(people.technologies),
    research:
      world.settlements.find(({ civ }) => civ === people.id) === home ? people.research : null,
    technology: people.focus.technology,
    expansion: people.focus.expansion,
    workers: workersOf(home, data),
    rate: home.workRate,
    buildRate: mul(home.workRate, strengths.building),
    held,
    room: (good) => partOf(good, wholeRoom(good)),
    sources,
    lying,
    seesCold: world.regions.some(
      (region) =>
        region.temperature === 'cold' && !isWater(region) && region.fog[people.id] !== FOG.unknown,
    ),
    farming: farmYield(world, home, land, knowledge, strengths, data),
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
    hardTime: hardTimeOf(world, land, data),
    foodToGrow: foodToGrow(world, people, home, data),
    gathersBest: home.roles.flatMap(
      (id) => data.roles.find((role) => role.id === id)?.gathers ?? [],
    ),
    winterLeft: isWinter(day, data) ? daysPerYear - (day % daysPerYear) : 0,
  };
}

/** People save up for the next tier when nothing else is missing (Lucas, 2027-01-01). */
function foodToGrow(world: World, people: Civilisation, home: Settlement, data: GameData): number {
  const next = nextTierIn(world, people, home, data);
  if (!next || home.people < fx(next.people)) return 0;
  if (next.needs.some(({ kind, done }) => kind !== 'food' && !done)) return 0;
  return next.needs.reduce((most, need) => (need.kind === 'food' ? need.days : most), 0);
}

/** The hard time that comes first, by what people see on the land around them. */
function hardTimeOf(world: World, land: readonly number[], data: GameData): HardTime | null {
  const day = dayOf(world);
  const { disasters } = data.defaults;
  const [next] = world.events
    .filter(({ starts, ends }) => day >= starts - disasters.warningDays && day < ends)
    .filter(({ regions }) => regions.some((id) => land.includes(id)))
    .sort((a, b) => a.starts - b.starts || a.id - b.id);
  if (!next) return null;
  const { kind, regions, starts, ends } = next;
  const left = new Map(regions.map((id) => [id, disasters[kind].foodMultiplier]));
  return {
    kind,
    until: Math.max(0, starts - day),
    lasts: ends - Math.max(day, starts),
    loses: sub(fx(1), shareOf(land, left)),
  };
}

/** Everything that can be gathered near a place, the best yield first. */
function sourcesOf(
  world: World,
  people: Civilisation,
  home: Settlement,
  {
    land,
    lying,
    knowledge,
    strengths,
  }: Pick<Look, 'lying'> & { land: number[]; knowledge: Knowledge; strengths: Strengths },
  data: GameData,
): Source[] {
  const day = dayOf(world);
  const foodLeft = foodLeftOn(world, day, data);
  const deposits = land.flatMap((id) => depositsIn(world, id));
  const kinds = kindsByResource(data);
  const sources = data.resources.flatMap((resource): Source[] => {
    const { id, technology } = resource;
    const usual = yieldWith(knowledge, day, resource, data);
    const knows = technology === null || people.technologies.includes(technology);
    if (usual === null || !knows) return [];
    const rate = mul(home.workRate, strengths.work(id));
    if (resource.raisedIn) {
      const fields = fieldsOf(world, home, land, resource, knowledge, data, foodLeft);
      const [best] = fields;
      if (!best) return [];
      const harvest = mul(mul(usual, rate), best.fertility);
      const most = fields.reduce((sum, { workers }) => add(sum, mul(harvest, fx(workers))), fx(0));
      return [{ resource, each: harvest, most }];
    }
    if (!lying.has(id) || !canFind(people, id, data)) return [];
    const share = shareOf(whereFound(world, land, resource), foodLeft);
    const each = mul(mul(usual, rate), share);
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

function farmYield(
  world: World,
  home: Settlement,
  land: number[],
  knowledge: Knowledge,
  strengths: Strengths,
  data: GameData,
): Fx {
  const crops = data.resources.filter(
    ({ raisedIn, id }) => raisedIn && knowledge.resources.has(id),
  );
  return crops.reduce((best, crop) => {
    const [field] = farmlandOf(world, home, land, crop, knowledge, data);
    const each = mul(crop.perWorkerPerDay ?? fx(0), strengths.work(crop.id));
    return field ? max(best, mul(each, field.fertility)) : best;
  }, fx(0));
}
