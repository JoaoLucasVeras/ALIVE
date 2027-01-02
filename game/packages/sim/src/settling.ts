import type { GameData } from '@alive/data';
import { distance, idToCell } from '@alive/hex';
import { isWater, mainTerrain } from '@alive/mapgen';
import { canFind } from './deposit.ts';
import type { Fx } from './fx.ts';
import { add, div, fx, max, mul, sub } from './fx.ts';
import { knowledgeIn } from './knowledge.ts';
import type { Settlers } from './mover.ts';
import { nameFor } from './place-names.ts';
import { placesOf } from './places.ts';
import type { Region } from './region.ts';
import { FOG, isContested } from './region.ts';
import { dayOf } from './season.ts';
import type { Settlement } from './settlement.ts';
import { createSettlement } from './settlement.ts';
import { lookAround } from './sight.ts';
import { coverLand } from './spreading.ts';
import { openStore } from './storage.ts';
import type { Store } from './store.ts';
import { amountOf, putIn, takeOut } from './store.ts';
import { TICKS_PER_DAY } from './ticks.ts';
import { daysInto, waysFrom, wayTo } from './walking.ts';
import { workedLand } from './worked-land.ts';
import type { World } from './world.ts';

/** A region where people could found a place. */
export interface NewPlace {
  region: number;
  points: number;
  /** How long the way there is. */
  days: number;
}

/**
 * Where the people who stand in `from` could found a place, the best first: free land they know and can
 * walk to, far enough from the other places of their people, with enough to eat. Of equal ones the
 * nearer, and then the lower id. `toward` is a region that the player ordered them to go to.
 */
export function newPlaces(
  world: World,
  { civ, from }: { civ: number; from: number },
  data: GameData,
  toward?: number,
): NewPlace[] {
  const { size, regions, settlements } = world;
  const { mostDays, regionsApart, foodKinds, points } = data.defaults.settlers;
  const cell = (id: number) => idToCell(size, id);
  const apart = [
    ...settlements.flatMap((home) => (home.civ === civ ? home.regions.slice(0, 1) : [])),
    ...world.movers.flatMap((other) =>
      other.kind === 'settlers' && other.civ === civ && other.region !== from ? [other.goal] : [],
    ),
  ].map(cell);
  const ways = waysFrom(world, civ, from, mostDays, data);
  const canLive = canLiveOn(world, civ, data);
  return [...ways]
    .flatMap(([id, { days }]): NewPlace[] => {
      const land = regions[id];
      if (!land || !canLive(land)) return [];
      if (apart.some((centre) => distance(centre, cell(id)) < regionsApart)) return [];
      const near = workedLand(world, createSettlement(-1, civ, id), data);
      const lying = new Set(near.flatMap((other) => regions[other]?.resources ?? []));
      if (foodsIn(world, civ, lying, data) < foodKinds) return [];
      const ahead =
        toward !== undefined &&
        distance(cell(id), cell(toward)) < distance(cell(from), cell(toward));
      const far = Math.max(0, distance(cell(from), cell(id)) - 1) * points.farther;
      const good =
        points.food +
        (lying.has('wood') ? points.wood : 0) +
        (land.coast || land.rivers.length > 0 ? points.water : 0) +
        (ahead ? points.ordered : 0);
      return [{ region: id, points: good - far, days }];
    })
    .sort((a, b) => b.points - a.points || a.days - b.days || a.region - b.region);
}

/** Free land where a people can live, as far as it knows: who holds land it does not see today, it cannot tell. */
function canLiveOn(world: World, civ: number, data: GameData): (land: Region) => boolean {
  const { temperatures } = knowledgeIn(world, civ, data);
  const covered = new Map(
    world.settlements.flatMap((home) => home.regions.map((id) => [id, home.civ] as const)),
  );
  return (land) => {
    if (isWater(land) || mainTerrain(land) === 'mountain') return false;
    if (land.temperature === 'cold' && !temperatures.has('cold')) return false;
    if (land.owner === civ || covered.get(land.id) === civ) return !covered.has(land.id);
    if (land.fog[civ] !== FOG.visible) return true;
    return land.owner === null && !covered.has(land.id) && !isContested(land, civ);
  };
}

/** How many kinds of food its people can gather of what lies somewhere. */
function foodsIn(
  { civilisations }: World,
  civ: number,
  lying: ReadonlySet<string>,
  data: GameData,
): number {
  const people = civilisations.find(({ id }) => id === civ);
  if (!people) return 0;
  return data.resources.filter(
    ({ id, food, technology, raisedIn, perWorkerPerDay }) =>
      food !== null &&
      !raisedIn &&
      perWorkerPerDay !== null &&
      lying.has(id) &&
      (technology === null || people.technologies.includes(technology)) &&
      canFind(people, id, data),
  ).length;
}

const foodFor = (people: Fx, days: number, { defaults }: GameData): Fx =>
  mul(mul(people, defaults.people.foodPerDay), fx(days));

/** The food that settlers take along for a way of so many days. */
export const foodToCarry = (days: number, data: GameData): Fx =>
  foodFor(fx(data.defaults.settlers.people), days + data.defaults.settlers.foodDays, data);

const isFood = (data: GameData): ((good: string) => boolean) => {
  const foods = new Set(
    [...data.resources, ...data.goods].flatMap(({ id, food }) => (food === null ? [] : [id])),
  );
  return (good) => foods.has(good);
};

/** Takes food out of a store, of every kind in proportion to what is there. */
function takeFood(from: Store, wanted: Fx, data: GameData): Store['goods'] {
  const eats = isFood(data);
  const foods = from.goods.filter(({ good }) => eats(good)).map((row) => ({ ...row }));
  const all = foods.reduce((sum, { amount }) => add(sum, amount), fx(0));
  if (all === 0) return [];
  let left = wanted;
  const taken = foods.map(({ good, amount }) => {
    const part = takeOut(from, good, div(mul(wanted, amount), all));
    left = sub(left, part);
    return { good, amount: part };
  });
  // What the rounding left over comes from whatever there is more of.
  for (const row of taken) {
    const more = takeOut(from, row.good, max(fx(0), left));
    row.amount = add(row.amount, more);
    left = sub(left, more);
  }
  return taken.filter(({ amount }) => amount > 0);
}

/** Ten people leave a place for a new one. Says whether there is a way. */
export function sendSettlers(
  world: World,
  home: Settlement,
  { region: goal, days }: Pick<NewPlace, 'region' | 'days'>,
  cause: Settlers['cause'],
  data: GameData,
): boolean {
  const { civ } = home;
  const [region] = home.regions;
  const store = world.stores.find(({ id }) => id === home.store);
  const people = fx(data.defaults.settlers.people);
  if (civ === null || region === undefined || !store || home.people < people) return false;
  const settlers: Settlers = {
    ...{ id: (world.movers.at(-1)?.id ?? -1) + 1, civ, kind: 'settlers', home: home.id },
    ...{ region, to: region, left: world.tick, arrives: world.tick, since: dayOf(world) },
    ...{ goal, people, goods: [], cause },
  };
  if (!setOff(world, settlers, data)) return false;
  settlers.goods = takeFood(store, foodToCarry(days, data), data);
  home.people = sub(home.people, people);
  world.movers.push(settlers);
  return true;
}

/** Goes on toward the goal. Says whether there is a way. */
function setOff(world: World, settlers: Settlers, data: GameData): boolean {
  const { civ, region, goal } = settlers;
  const ways = waysFrom(world, civ, region, 2 * data.defaults.settlers.mostDays, data);
  const to = wayTo(ways, goal)?.[1];
  if (to === undefined) return false;
  settlers.to = to;
  settlers.left = world.tick;
  settlers.arrives = world.tick + daysInto(world, to, data) * TICKS_PER_DAY;
  return true;
}

/**
 * Settlers have come to the next region. They eat, look around and go on. Where they wanted to live they
 * found a place, and when that land is no longer free they look for other land, or go back to their
 * people. False when they have arrived.
 */
export function goOnToSettle(world: World, settlers: Settlers, data: GameData): boolean {
  const { civ, people } = settlers;
  const walked = Math.trunc((world.tick - settlers.left) / TICKS_PER_DAY);
  const pack: Store = { id: -1, goods: settlers.goods };
  takeFood(pack, foodFor(people, walked, data), data);
  settlers.region = settlers.to;
  lookAround(world, civ, settlers.region, data.defaults.sight.scout);
  const here = settlers.region;

  const own = placesOf(world, civ).find(({ regions }) => regions[0] === here);
  if (own && settlers.goal === here) {
    own.people = add(own.people, people);
    const store = world.stores.find(({ id }) => id === own.store);
    for (const { good, amount } of settlers.goods) if (store) putIn(store, good, amount);
    return false;
  }
  const goal = world.regions[settlers.goal];
  const isFree = canLiveOn(world, civ, data);
  const goesBack = placesOf(world, civ).some(({ regions }) => regions[0] === settlers.goal);
  if (here === settlers.goal && goal && isFree(goal)) {
    found(world, settlers, data);
    return false;
  }
  if (here !== settlers.goal && goal && (goesBack || isFree(goal)) && setOff(world, settlers, data))
    return true;
  const [other] = newPlaces(world, { civ, from: here }, data);
  const ways = waysFrom(world, civ, here, 2 * data.defaults.settlers.mostDays, data);
  const back = placesOf(world, civ)
    .flatMap(({ regions: [region = -1] }) => {
      const way = ways.get(region);
      return way ? [{ region, days: way.days }] : [];
    })
    .sort((a, b) => a.days - b.days || a.region - b.region);
  for (const next of [...(other ? [other] : []), ...back]) {
    settlers.goal = next.region;
    if (next.region === here) {
      found(world, settlers, data);
      return false;
    }
    if (setOff(world, settlers, data)) return true;
  }
  // There is nowhere left to go, so they are lost.
  return false;
}

/** A camp where the settlers stand now, with what they still carry. */
function found(world: World, { civ, region, people, goods }: Settlers, data: GameData): void {
  const id = (world.settlements.at(-1)?.id ?? -1) + 1;
  const camp = { ...createSettlement(id, civ, region), people };
  const own = [...world.settlements.filter((home) => home.civ === civ), world.civilisations[civ]];
  const names = new Set(own.map((row) => row?.name ?? ''));
  const land = world.regions[region];
  if (land) camp.name = nameFor(land, names);
  coverLand(world, camp, region, data);
  world.settlements.push(camp);
  const store = openStore(world, camp);
  for (const { good, amount } of goods) putIn(store, good, amount);
}

/** How many days of food a store holds beyond what settlers would take along, for those who stay. */
export function foodDaysAfter(store: Store, eaters: Fx, days: number, data: GameData): Fx {
  const eats = isFood(data);
  const held = store.goods.reduce(
    (sum, { good }) => (eats(good) ? add(sum, amountOf(store, good)) : sum),
    fx(0),
  );
  const left = sub(held, foodToCarry(days, data));
  const meal = mul(sub(eaters, fx(data.defaults.settlers.people)), data.defaults.people.foodPerDay);
  return left <= 0 || meal <= 0 ? fx(0) : div(left, meal);
}
