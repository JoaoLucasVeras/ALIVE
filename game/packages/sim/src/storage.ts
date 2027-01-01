import type { GameData } from '@alive/data';
import type { Fx } from './fx.ts';
import { add, fx, max, mul, sub } from './fx.ts';
import type { Settlement } from './settlement.ts';
import type { Store } from './store.ts';
import { amountOf, createStore } from './store.ts';
import type { World } from './world.ts';

type StorageRules = Pick<GameData, 'resources' | 'goods' | 'defaults'>;

/** The technologies that change how food is kept. What the others do comes with research. */
export const BASKETS = 'basket_weaving';
export const POTTERY = 'pottery';

/** Gives a place a store of its own. From then on its people eat, and can grow or starve. */
export function openStore(world: World, home: Settlement): Store {
  if (home.store !== null) throw new RangeError(`Place ${home.id} has a store already`);
  // A store is named after the first place that shares it.
  const store = createStore(home.id);
  world.stores = [...world.stores, store].sort((a, b) => a.id - b.id);
  home.store = store.id;
  return store;
}

/** The places around each store, by the store's id. Both are in order. */
export function homesByStore({ settlements }: World): Map<number, Settlement[]> {
  const homes = new Map<number, Settlement[]>();
  for (const home of settlements) {
    if (home.store === null) continue;
    const others = homes.get(home.store);
    if (others) others.push(home);
    else homes.set(home.store, [home]);
  }
  return homes;
}

/** How much of any one good some places can keep. Each good has this room for itself. */
export type Room = (good: string) => Fx;

/**
 * The room of places that share a store, all of one people. A place without a storehouse keeps a
 * little. Baskets and pottery make more room for food, and together they count twice.
 */
export function roomOf(
  world: Pick<World, 'civilisations'>,
  homes: readonly Settlement[],
  data: StorageRules,
): Room {
  const { storage } = data.defaults;
  const usual = homes.reduce((sum, home) => add(sum, placeHolds(home, data)), fx(0));
  let food = usual;
  if (knows(world, homes, BASKETS)) food = mul(food, storage.basketsFoodMultiplier);
  if (knows(world, homes, POTTERY)) food = mul(food, storage.potteryFoodMultiplier);
  const foods = new Set(
    [...data.resources, ...data.goods].filter((row) => row.food !== null).map(({ id }) => id),
  );
  return (good) => (foods.has(good) ? food : usual);
}

function placeHolds({ buildings }: Settlement, { defaults }: StorageRules): Fx {
  const { storehouseHoldsOfEachGood, placeHoldsOfEachGood } = defaults.storage;
  const storehouses = buildings.filter((id) => id === 'storehouse').length;
  return storehouses > 0 ? mul(storehouseHoldsOfEachGood, fx(storehouses)) : placeHoldsOfEachGood;
}

/** Whether the people of these places know a technology. Independent peoples know none yet. */
export function knows(
  { civilisations }: Pick<World, 'civilisations'>,
  homes: readonly Settlement[],
  technology: string,
): boolean {
  const people = civilisations.find(({ id }) => id === homes[0]?.civ);
  return people?.technologies.includes(technology) ?? false;
}

export interface StoreWithRoom {
  store: Store;
  room: Room;
}

/** Every store with its room, by the store's id. */
export function storesWithRoom(world: World, data: StorageRules): Map<number, StoreWithRoom> {
  const homes = homesByStore(world);
  return new Map(
    world.stores.map((store) => [
      store.id,
      { store, room: roomOf(world, homes.get(store.id) ?? [], data) },
    ]),
  );
}

/** How much more of a good fits. Nothing when the store is full. */
export function spaceFor(store: Store, good: string, room: Room): Fx {
  return max(fx(0), sub(room(good), amountOf(store, good)));
}
