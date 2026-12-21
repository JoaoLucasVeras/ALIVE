import type { Fx } from '@alive/sim';
import { add, div, fx, max, min, mul, sub } from '@alive/sim';
import type { Catalogue } from '../catalogue.ts';
import type { Civilisation, Settlement, Store, TestWorld } from '../test-world.ts';

const EATEN = fx(0.4);
/** Room for each good. Keeps the test world in the same shape for as long as it runs. */
const ROOM = fx(1000);

/** Stand-in for labour: splits the workers over gathering and every building. */
export function assignWork(settlement: Settlement): void {
  const workers = mul(settlement.people, fx(0.6));
  const places = settlement.jobs.length + 1;
  const each = div(workers, fx(places));
  let left = workers;
  for (let job = settlement.jobs.length - 1; job > 0; job--) {
    const given = min(each, left);
    settlement.jobs[job] = given;
    left = sub(left, given);
  }
  settlement.jobs[0] = left;
}

/** Stand-in for gathering: takes from every deposit within reach, with a tool bonus. */
export function gather(world: TestWorld, catalogue: Catalogue, settlement: Settlement): void {
  const store = world.stores[settlement.store];
  if (!store) return;
  const tools = catalogue.tools.some((tool) => (store.amounts[tool] ?? 0) > 0) ? fx(1.5) : fx(1);
  const share = div(settlement.jobs[0] ?? fx(0), fx(settlement.reach.length));
  for (const id of settlement.reach) {
    const region = world.regions[id];
    if (!region) continue;
    const parts = fx(Math.max(1, region.deposits.length));
    for (const deposit of region.deposits) {
      let taken = mul(mul(div(share, parts), tools), region.fertility);
      if (region.contested) taken = mul(taken, fx(0.5));
      taken = min(taken, deposit.left);
      deposit.left = sub(deposit.left, taken);
      put(store, deposit.good, taken);
    }
  }
}

/** Stand-in for crafting: each building makes what its stores allow, by the first way that works. */
export function craft(world: TestWorld, catalogue: Catalogue, settlement: Settlement): void {
  const store = world.stores[settlement.store];
  if (!store) return;
  settlement.buildings.forEach((building, place) => {
    const recipes = catalogue.buildings[building] ?? [];
    const workers = div(settlement.jobs[place + 1] ?? fx(0), fx(Math.max(1, recipes.length)));
    for (const recipe of recipes) {
      for (const way of recipe.ways) {
        let batches = workers;
        for (const input of way) {
          let most = fx(0);
          for (const good of input.anyOf)
            most = max(most, div(store.amounts[good] ?? fx(0), input.qty));
          batches = min(batches, most);
        }
        if (batches <= 0) continue;
        for (const input of way) {
          let needed = mul(batches, input.qty);
          for (const good of input.anyOf) {
            const used = min(needed, store.amounts[good] ?? fx(0));
            put(store, good, sub(fx(0), used));
            needed = sub(needed, used);
          }
        }
        put(store, recipe.makes, mul(batches, recipe.qty));
        break;
      }
    }
  });
}

/** Stand-in for stores: joins places linked by road, wears out tools and lets food spoil. */
export function keepStores(world: TestWorld, catalogue: Catalogue, store: Store): void {
  let end = store.id;
  for (let next = world.settlements[end]?.roadTo ?? -1; next >= 0;) {
    end = next;
    next = world.settlements[end]?.roadTo ?? -1;
  }
  const joined = world.stores[end];
  for (let good = 0; good < store.amounts.length; good++) {
    const amount = store.amounts[good] ?? fx(0);
    put(store, good, sub(fx(0), mul(amount, catalogue.spoils[good] ?? fx(0))));
    if (!joined || joined === store) continue;
    // Places on one road even out what they hold.
    const moved = fx(Math.trunc((amount - (joined.amounts[good] ?? 0)) / 4000));
    put(store, good, sub(fx(0), moved));
    put(joined, good, moved);
  }
  for (const tool of catalogue.tools) put(store, tool, fx(-0.5));
}

/** Stand-in for eating: shares the meal over every kind of food in store. */
export function eat(world: TestWorld, catalogue: Catalogue, settlement: Settlement): void {
  const store = world.stores[settlement.store];
  if (!store) return;
  let needed = mul(settlement.people, EATEN);
  let kinds = catalogue.foods.filter((food) => (store.amounts[food] ?? 0) > 0);
  while (needed > 0 && kinds.length > 0) {
    const each = add(div(needed, fx(kinds.length)), fx(0.001));
    for (const food of kinds) {
      const eaten = min(min(each, needed), store.amounts[food] ?? fx(0));
      put(store, food, sub(fx(0), eaten));
      needed = sub(needed, eaten);
    }
    kinds = kinds.filter((food) => (store.amounts[food] ?? 0) > 0);
  }
  settlement.hungryDays = needed > 0 ? settlement.hungryDays + 1 : 0;
}

/** Stand-in for population: grows or shrinks, and swings back so the test world stays as large. */
export function grow(settlement: Settlement): void {
  const usual = fx([14, 80, 240, 560][settlement.tier] ?? 14);
  const houses = mul(usual, fx(1.1));
  const change = mul(settlement.people, settlement.hungryDays > 5 ? fx(-0.01) : fx(0.005));
  settlement.people = max(min(add(settlement.people, change), houses), mul(usual, fx(0.9)));
}

/** Stand-in for research: adds up the thinkers and looks through the tree for what is next. */
export function research(world: TestWorld, catalogue: Catalogue, civ: Civilisation): void {
  for (const settlement of world.settlements) {
    if (settlement.civ === civ.id)
      civ.research = add(civ.research, mul(settlement.people, fx(0.05)));
  }
  const open = catalogue.technologies.flatMap((technology, id) =>
    !civ.known[id] && technology.requires.every((other) => civ.known[other]) ? [id] : [],
  );
  if (!open.includes(civ.researching)) civ.researching = open[0] ?? -1;
  // Nothing is ever finished, so there is always as much to look through.
  if (civ.research > fx(5000)) civ.research = fx(0);
}

function put(store: Store, good: number, amount: Fx): void {
  const before = store.amounts[good] ?? fx(0);
  const after = min(ROOM, max(fx(0), add(before, amount)));
  store.amounts[good] = after;
  store.change[good] = sub(after, before);
}
