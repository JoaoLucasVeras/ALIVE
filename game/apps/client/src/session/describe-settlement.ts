import type { FoodGroup, GameData } from '@alive/data';
import { neighbourIds } from '@alive/hex';
import type { JobKind, Settlement, Store, TierNeed } from '@alive/sim';
import {
  foodDaysIn,
  fx,
  JOB_KINDS,
  mul,
  nextTier,
  roomFor,
  roomOf,
  toNumber,
  workersOf,
} from '@alive/sim';
import { DESIGN } from './design-data.ts';
import { describeLand } from './land-words.ts';
import type {
  FoodState,
  NextTier,
  SettlementState,
  SiteState,
  StoreGroup,
} from './session-view.ts';
import { roleChange, roleGives, roleName, roleReason } from './role-words.ts';
import { TIER_NAMES } from './tier-names.ts';
import type { WorldState } from './worker-session.ts';

const KINDS: Readonly<Record<JobKind, string>> = {
  gather: 'Gathering',
  craft: 'Crafting',
  build: 'Building',
  haul: 'Hauling',
  road: 'Road building',
  learn: 'Learning',
};
const FOOD_NAMES: readonly [FoodGroup, string][] = [
  ['staple', 'Staples'],
  ['protein', 'Protein'],
  ['extras', 'Extras'],
];
const { people: PEOPLE_RULES } = DESIGN.defaults;
const STORABLE = new Map([...DESIGN.resources, ...DESIGN.goods].map((row) => [row.id, row]));
const BUILDINGS = new Map(DESIGN.buildings.map((row) => [row.id, row]));
const MADE = madeForUse(DESIGN);

/** What one settlement's panel shows. All of it comes from what the player's people knows. */
export function describeSettlement(
  world: WorldState,
  home: Settlement,
  civ: string,
): SettlementState {
  const nameOf = (place: Settlement): string => place.name || civ;
  const store = world.stores.find(({ id }) => id === home.store);
  const sharing = world.settlements.filter((place) => store && place.store === store.id);
  const food = store && describeFood(world, home);
  const next = describeNext(world, home);
  const change = roleChange(home);
  const people = Math.floor(toNumber(home.people));
  const others = describeOthers(home, people);
  return {
    id: home.id,
    name: nameOf(home),
    tier: TIER_NAMES[home.tier],
    ...(home.id === world.settlements[0]?.id && { title: 'first home' }),
    people,
    regions: home.regions,
    ...(next && { next }),
    land: describeLand(world, home),
    roles: home.roles.map((id) => ({
      name: roleName(id),
      words: `${roleGives(id)} ${roleReason(id, home, world.civilisation)}`.trim(),
    })),
    ...(change && { roleChange: change }),
    ...(food && { food }),
    homes: describeHomes(home, people),
    sites: home.sites.map(describeSite),
    huts: [0, 0],
    work: describeWork(home),
    ...(others && { others }),
    stores: store ? describeStores(world, store, sharing) : [],
    sharedWith: sharing.filter((place) => place !== home).map(nameOf),
    neighbours: [],
  };
}

/** What it takes to become larger, by the same rule as the simulation. Nothing for a town yet. */
function describeNext(world: WorldState, home: Settlement): NextTier | undefined {
  const { size, regions, people, civilisation } = world;
  const beside = new Set(home.regions.flatMap((region) => neighbourIds(size, region)));
  const besideOwned = [...beside].filter(
    (id) => !home.regions.includes(id) && regions[id]?.now?.owner === people,
  ).length;
  const { technologies } = civilisation;
  const facts = { foodDays: foodDaysIn(world, home, DESIGN), technologies, besideOwned };
  const next = nextTier(home, facts, DESIGN);
  if (!next) return undefined;
  const needs = next.needs.map((need) => ({ what: needWords(need), done: need.done }));
  return { tier: TIER_NAMES[next.tier], people: next.people, needs };
}

function needWords(need: TierNeed): string {
  switch (need.kind) {
    case 'building':
      return `A ${lowerBuilding(need.building)}`;
    case 'food':
      return `Food for ${need.days} days`;
    case 'land':
      return 'A claimed region next to it';
    case 'technology':
      return `A ${DESIGN.eras.find(({ id }) => id === need.era)?.name ?? ''} era technology`;
  }
}

const lowerBuilding = (id: string): string => (BUILDINGS.get(id)?.name ?? id).toLowerCase();

function describeFood(world: WorldState, home: Settlement): FoodState {
  const words = foodWords(home);
  return {
    days: toNumber(foodDaysIn(world, home, DESIGN)),
    groups: FOOD_NAMES.map(([id, name]) => ({ name, eaten: home.foodGroups.includes(id) })),
    ...(words && { words }),
    hungry: home.hungryDays > 0,
  };
}

function foodWords({ hungryDays, foodGroups }: Settlement): string | undefined {
  const { hungryDaysBeforeLoss: limit, growthByFoodGroups } = PEOPLE_RULES;
  if (hungryDays > 0) {
    const then = hungryDays > limit ? 'People are dying.' : `After ${limit} days people die.`;
    return `Not enough to eat for ${hungryDays} ${hungryDays === 1 ? 'day' : 'days'}. ${then}`;
  }
  if (foodGroups.length === 0) return undefined;
  const faster = Math.round(toNumber(growthByFoodGroups[foodGroups.length - 1] ?? fx(1)) * 100);
  return faster > 100
    ? `A varied diet: your people grow ${faster - 100}% faster.`
    : 'Everyone eats the same. Other foods would help them grow faster.';
}

function describeHomes(home: Settlement, people: number): SettlementState['homes'] {
  const room = toNumber(roomFor(home, DESIGN));
  const houses = home.buildings.filter((id) => id === 'house').length;
  const built = houses === 1 ? '1 house' : `${houses} houses`;
  const words = houses > 0 ? `${built} and the first tents` : 'The first tents';
  const full = people >= room;
  return { room, full, words: full ? `${words} are full, so nobody can be born.` : `${words}.` };
}

function describeSite({ building, work, stopped }: Settlement['sites'][number]): SiteState {
  const row = BUILDINGS.get(building);
  const name = row?.name ?? building;
  if (stopped?.why === 'materials') {
    const missing = stopped.missing.map((any) => listOf(any.map(lowerName), 'or'));
    return { name, done: 0, waitsFor: listOf(missing, 'and') };
  }
  return { name, done: row?.days ? work / row.days : 0 };
}

function describeWork({ jobs }: Settlement): SettlementState['work'] {
  return JOB_KINDS.flatMap((kind) => {
    const same = jobs.filter((job) => job.kind === kind).sort((a, b) => b.workers - a.workers);
    if (same.length === 0) return [];
    const parts = same.flatMap((job) => {
      if (job.kind === 'gather') return [`${nameOfGood(job.resource)} ${job.workers}`];
      return job.kind === 'craft' ? [`${recipeName(job.recipe)} ${job.workers}`] : [];
    });
    return [{ kind: KINDS[kind], people: same.reduce((n, { workers }) => n + workers, 0), parts }];
  });
}

/** Who has no job. Undefined while nobody has one, as the panel then says that instead. */
function describeOthers(home: Settlement, people: number): string | undefined {
  const busy = home.jobs.reduce((sum, { workers }) => sum + workers, 0);
  if (busy === 0) return undefined;
  const able = workersOf(home, DESIGN);
  const free = able - busy;
  const parts = [
    `${people - able - home.away} are children and elders`,
    ...(home.away > 0 ? [`${home.away} ${home.away === 1 ? 'is' : 'are'} out scouting`] : []),
    ...(free > 0 ? [`${free} ${free === 1 ? 'has' : 'have'} no work`] : []),
  ];
  const last = parts.length > 1 ? `, and ${parts.pop()}` : '';
  return `${parts.join(', ')}${last}.`;
}

function describeStores(
  { civilisation }: WorldState,
  { goods }: Store,
  sharing: readonly Settlement[],
): StoreGroup[] {
  // The list holds only this people, so its id says nothing about its place in it.
  const roomIn = roomOf({ civilisations: [civilisation] }, sharing, DESIGN);
  const groups = new Map<string, StoreGroup>(
    ['Food', 'Materials', 'Tools and goods'].map((name) => [name, { name, goods: [] }]),
  );
  for (const { good, amount } of [...goods].sort((a, b) => b.amount - a.amount)) {
    const row = STORABLE.get(good);
    const group = groups.get(row?.food ? 'Food' : MADE.has(good) ? 'Tools and goods' : 'Materials');
    const room = roomIn(good);
    if (!group) continue;
    group.room = toNumber(room);
    // A store that was full this morning has lost or used a little by the evening.
    const full = amount >= mul(room, fx(0.99));
    group.goods.push({ id: good, name: nameOfGood(good), amount: toNumber(amount), full });
  }
  return [...groups.values()].filter((group) => group.goods.length > 0);
}

/** Made goods that people use as they are: tools, and whatever nothing else is made from. */
function madeForUse({ goods, recipes, buildings, tools }: GameData): ReadonlySet<string> {
  const inputs = [
    ...recipes.flatMap(({ ways }) => ways.flatMap((way) => way.inputs)).filter((i) => !i.wears),
    ...buildings.flatMap(({ costs }) => costs.flatMap(({ materials }) => materials)),
  ];
  const used = new Set(inputs.flatMap((input) => input.goods));
  const isTool = (id: string): boolean => tools.some(({ good }) => good === id);
  return new Set(goods.map(({ id }) => id).filter((id) => isTool(id) || !used.has(id)));
}

const nameOfGood = (id: string): string => STORABLE.get(id)?.name ?? id;
const lowerName = (id: string): string => nameOfGood(id).toLowerCase();
const recipeName = (id: string): string =>
  nameOfGood(DESIGN.recipes.find((row) => row.id === id)?.makes ?? id);

/** "wood", "wood or planks", "wood, stone and clay". */
function listOf(words: readonly string[], last: string): string {
  if (words.length < 2) return words.join('');
  return `${words.slice(0, -1).join(', ')} ${last} ${words.at(-1)}`;
}
