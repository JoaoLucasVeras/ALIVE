// Two places on this page. Stores, roads, room, spoiling, jobs, gathering and eating are the game's own code. Stand-ins for
// later steps: who plans the day (`plan`, item 55), and what builds a storehouse or a road (items 47 and 55), here a button.
import type { GameData } from '../../../../game/packages/data/src/index.ts';
import type { Settlement, Store, System, World } from '../../../../game/packages/sim/src/index.ts';
import { add, amountOf, buildRoad, createSettlement, createWorld, cutRoad, dayOf, fx, homesByStore, isWinter, mul, openStore, putIn, roomOf, spaceFor, step, SYSTEMS, TICKS_PER_DAY, toNumber, workersOf, yieldOn } from '../../../../game/packages/sim/src/index.ts';

export interface Choice { keeps: number; road: boolean; houses: [boolean, boolean]; baskets: boolean; pottery: boolean }
export interface StoreDay { places: number[]; goods: Record<string, number>; room: number; foodRoom: number; days: number }
export interface Day { day: number; stores: StoreDay[]; people: number[]; hungry: boolean[]; jobs: Record<string, number>[]; spoilt: number; lost: number }
export const GOODS = ['berries', 'game', 'wood', 'stone', 'hides'] as const;
export const PLACES = [{ name: 'Valley camp', people: 20 }, { name: 'Hill camp', people: 10 }] as const;
const FOODS = ['berries', 'game'], USED = ['labour', 'tools', 'gathering', 'stores', 'eating', 'spoilage', 'population', 'environment'];

/** A real generated map, and the regions the road crosses. Both ends have game. Berries and wood lie only at the first, stone only at the last. */
const HOMES = { seed: 5, path: [500, 553, 605, 658] };

export class Land {
  readonly world: World; readonly data: GameData; readonly days: Day[] = [];
  #spoilt = 0; #lost = 0; readonly #systems: System[];
  constructor(design: GameData, choice: Choice) {
    this.data = { ...design, defaults: { ...design.defaults, storage: { ...design.defaults.storage, placeHoldsOfEachGood: fx(choice.keeps) } } };
    this.world = createWorld({ seed: HOMES.seed, civilisations: 1, size: 'small' }, this.data);
    const { world } = this, ends = [HOMES.path[0]!, HOMES.path.at(-1)!];
    PLACES.forEach(({ people }, id) => {
      // Every home is full, so nobody is born and the numbers stay easy to compare.
      const home: Settlement = { ...createSettlement(id, 0, ends[id]!), people: fx(people), buildings: Array.from({ length: (people - 10) / 5 }, () => 'house') };
      world.settlements.push(home); const store = openStore(world, home);
      for (const food of FOODS) putIn(store, food, fx(people * 2)); putIn(store, 'wood', fx(10));
    });
    this.#systems = [{ name: 'plan', every: 'day', run: () => world.stores.forEach((store) => this.#plan(store)) }, ...SYSTEMS.filter(({ name }) => USED.includes(name)).map((system): System => system.every !== 'day' ? system : { ...system, run: (w, d) => {
      const before = this.#all(); system.run(w, d);
      if (system.name === 'spoilage') this.#spoilt += before - this.#all(); if (system.name === 'stores') this.#lost += before - this.#all();
    } })];
    this.choose(choice); this.#note();
  }
  /** Takes over what the buttons say. A road or a storehouse counts from the next day. */
  choose({ road, houses, baskets, pottery }: Choice): void {
    const { world } = this, { path } = HOMES;
    for (let i = 1; i < path.length; i++) (road ? buildRoad : cutRoad)(world, path[i - 1]!, path[i]!);
    world.settlements.forEach((home, i) => { home.buildings = [...home.buildings.filter((id) => id !== 'storehouse'), ...(houses[i] ? ['storehouse'] : [])]; });
    world.civilisations[0]!.technologies = [...(baskets ? ['basket_weaving'] : []), ...(pottery ? ['pottery'] : [])];
  }
  next(): void { this.#spoilt = this.#lost = 0; for (let i = 0; i < TICKS_PER_DAY; i++) step(this.world, this.data, [], this.#systems); this.#note(); }
  #all(): number { return this.world.stores.reduce((sum, { goods }) => sum + goods.reduce((n, { amount }) => n + amount, 0), 0) / 1000; }

  /**
   * The stand-in for the AI. Places that share a store need food for today and a tenth of what is short of 15 days. Whoever finds
   * most food goes first, and what is still missing is left to the next place. Everybody else fetches wood or stone.
   */
  #plan(store: Store): void {
    const { world, data } = this, homes = homesByStore(world).get(store.id)!, room = roomOf(world, homes, data), winter = isWinter(dayOf(world), data);
    const bring = (id: string): number => yieldOn(dayOf(world), data.resources.find((row) => row.id === id)!, data)!, lies = (home: Settlement, id: string): boolean => world.regions[home.regions[0]!]!.resources.includes(id);
    const meal = homes.reduce((n, { people }) => n + mul(people, data.defaults.people.foodPerDay), 0), held = FOODS.reduce((n, food) => n + amountOf(store, food), 0);
    // Today's meal is eaten after gathering, so it makes room.
    const open: Record<string, number> = Object.fromEntries(GOODS.map((id) => [id, spaceFor(store, id, room) + (FOODS.includes(id) ? meal / 2 : 0)]));
    const best = (home: Settlement): number => Math.max(...FOODS.filter((id) => lies(home, id)).map(bring));
    let goal = meal + Math.max(0, meal * 15 - held) / 10;
    for (const home of [...homes].sort((a, b) => best(b) - best(a) || a.id - b.id)) {
      const plan: Record<string, number> = {}; let left = workersOf(home, data);
      const pick = (ids: readonly string[], order: (a: string, b: string) => number): string | undefined => ids.filter((id) => lies(home, id) && open[id]! > 0).sort(order)[0];
      const send = (id: string): void => { plan[id] = (plan[id] ?? 0) + 1; open[id]! -= bring(id); left--; };
      while (left > 0 && goal > 0) { const food = pick(FOODS, (a, b) => (winter ? bring(b) - bring(a) : (plan[a] ?? 0) - (plan[b] ?? 0))); if (!food) break; send(food); goal -= bring(food); }
      while (left > 0) { const id = pick(['wood', 'stone'], (a, b) => (plan[a] ?? 0) - (plan[b] ?? 0)); if (!id) break; send(id); }
      home.plan = Object.entries(plan).map(([resource, n]) => ({ kind: 'gather', resource, share: fx(n) }));
      if (left > 0) home.plan.push({ kind: 'learn', share: fx(left) });
    }
  }
  #note(): void {
    const { world, data } = this, around = homesByStore(world), eats = data.defaults.people.foodPerDay;
    this.days.push({ day: dayOf(world), spoilt: this.#spoilt, lost: this.#lost, people: world.settlements.map(({ people }) => toNumber(people)), hungry: world.settlements.map(({ hungryDays }) => hungryDays > 0),
      jobs: world.settlements.map(({ jobs }) => Object.fromEntries(jobs.map((job) => [job.kind === 'gather' ? job.resource : 'idle', job.workers]))),
      stores: world.stores.map((store) => {
        const homes = around.get(store.id)!, room = roomOf(world, homes, data), meal = homes.reduce((sum, { people }) => add(sum, mul(people, eats)), fx(0));
        return { places: homes.map(({ id }) => id), room: toNumber(room('wood')), foodRoom: toNumber(room('berries')), goods: Object.fromEntries(GOODS.map((id) => [id, toNumber(amountOf(store, id))])), days: (amountOf(store, 'berries') + amountOf(store, 'game')) / meal };
      }) });
  }
}
