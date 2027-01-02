import type { GameData } from '@alive/data';
import type { Fx } from '../fx.ts';
import { add, div, fx, min, mul, sub } from '../fx.ts';
import { roadNetworks } from '../roads.ts';
import type { Settlement } from '../settlement.ts';
import type { Room } from '../storage.ts';
import { homesByStore, roomOf } from '../storage.ts';
import type { Store } from '../store.ts';
import { createStore, putIn, takeOut } from '../store.ts';
import type { World } from '../world.ts';

type StorageRules = Pick<GameData, 'resources' | 'goods' | 'technologies' | 'defaults'>;

/**
 * Places of one people that a road joins share one store. When the last road between them is gone,
 * each side takes its part. What does not fit in a store is lost, as when a storehouse is gone.
 */
export function keepStores(world: World, data: StorageRules): void {
  const groups = joinedByRoad(world);
  if (hasChanged(world, groups)) shareAgain(world, groups, data);
  const homes = homesByStore(world);
  for (const store of world.stores) {
    const room = roomOf(world, homes.get(store.id) ?? [], data);
    for (const { good, amount } of [...store.goods]) {
      if (amount > room(good)) takeOut(store, good, sub(amount, room(good)));
    }
  }
}

/** The places that should share a store. The groups and the places in them are in order. */
function joinedByRoad(world: World): Settlement[][] {
  const network = roadNetworks(world);
  const groups = new Map<string, Settlement[]>();
  for (const home of world.settlements) {
    if (home.store === null) continue;
    // Each independent place is a people of its own.
    const people = home.civ ?? `alone ${home.id}`;
    const key = `${people}, ${network(home.regions[0] ?? -1)}`;
    const others = groups.get(key);
    if (others) others.push(home);
    else groups.set(key, [home]);
  }
  return [...groups.values()];
}

/** A store is named after the first place that shares it. */
const nameOf = (group: readonly Settlement[]): number => group[0]?.id ?? 0;

function hasChanged({ stores }: World, groups: readonly Settlement[][]): boolean {
  return (
    stores.length !== groups.length ||
    groups.some((group, i) => {
      const id = nameOf(group);
      return stores[i]?.id !== id || group.some(({ store }) => store !== id);
    })
  );
}

function shareAgain(world: World, groups: readonly Settlement[][], data: StorageRules): void {
  const stores = groups.map((group) => createStore(nameOf(group)));
  for (const old of world.stores) {
    const sides = groups.flatMap((group, i) => {
      const into = stores[i];
      const homes = group.filter(({ store }) => store === old.id);
      if (!into || homes.length === 0) return [];
      const people = homes.reduce((sum, home) => add(sum, home.people), fx(0));
      return [{ into, people, room: roomOf(world, homes, data) }];
    });
    for (const { good, amount } of old.goods) divide(good, amount, sides);
  }
  groups.forEach((group) => {
    for (const home of group) home.store = nameOf(group);
  });
  world.stores = stores;
}

interface Side {
  into: Store;
  people: Fx;
  room: Room;
}

/**
 * Divides one good by how many people each side has. What does not fit on one side goes to the
 * others, so nothing is lost by dividing: together they have the room that they had before.
 */
function divide(good: string, amount: Fx, sides: readonly Side[]): void {
  const parts = sides.map(({ people, room }) => ({ people, room: room(good), part: fx(0) }));
  let left = amount;
  while (left > 0) {
    const open = parts.filter(({ part, room }) => part < room);
    const [first] = open;
    // More than ever fits. It is put down somewhere, and lost later today.
    if (!first) break;
    const people = open.reduce((sum, side) => add(sum, side.people), fx(0));
    const whole = left;
    const give = (side: (typeof parts)[number], wanted: Fx): void => {
      const given = min(min(wanted, left), sub(side.room, side.part));
      side.part = add(side.part, given);
      left = sub(left, given);
    };
    for (const side of open) {
      give(side, people > 0 ? div(mul(whole, side.people), people) : div(whole, fx(open.length)));
    }
    // A last few thousandths that cannot be divided.
    if (left === whole) give(first, left);
  }
  sides.forEach(({ into }, i) => {
    putIn(into, good, add(parts[i]?.part ?? fx(0), i === 0 ? left : fx(0)));
  });
}
