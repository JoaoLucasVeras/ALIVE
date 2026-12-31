// The village on this page. Jobs, gathering, building, stores, eating, births, winter and what grows back are the game's own
// code. The one stand-in is `plan`, because the AI that decides who works and what to build is item 55.
import type { GameData } from '../../../../game/packages/data/src/index.ts';
import type { Settlement, Site, Store, System, World } from '../../../../game/packages/sim/src/index.ts';
import { amountOf, costOf, createSettlement, createWorld, dayOf, fx, isWinter, openStore, planBuilding, putIn, roomFor, roomOf, step, SYSTEMS, TICKS_PER_DAY, toNumber, workersOf, yieldOn } from '../../../../game/packages/sim/src/index.ts';

export interface Choice { houses: boolean; builders: number }
export interface Day { day: number; people: number; room: number; wood: number; holds: number; food: number; hungry: boolean; winter: boolean; buildings: string[]; sites: Site[]; jobs: Record<string, number> }
const FOODS = ['berries', 'game'], USED = ['labour', 'gathering', 'crafting', 'construction', 'stores', 'eating', 'spoilage', 'population', 'environment'];
export const KNOWN = ['agriculture', 'flint_knapping', 'foraging_lore'];

export class Village {
  readonly world: World; readonly data: GameData; readonly days: Day[] = []; choice: Choice;
  readonly #home: Settlement; readonly #store: Store; readonly #systems: System[];
  constructor(data: GameData, choice: Choice) {
    this.data = data; this.choice = choice;
    this.world = createWorld({ seed: 6, civilisations: 1, size: 'small' }, data); this.world.civilisations[0]!.technologies = [...KNOWN];
    const here = this.world.regions.find(({ resources }) => [...FOODS, 'wood'].every((id) => resources.includes(id)))!;
    this.#home = { ...createSettlement(0, 0, here.id), people: fx(10) }; this.world.settlements.push(this.#home); this.#store = openStore(this.world, this.#home);
    putIn(this.#store, 'berries', fx(40));
    this.#systems = [{ name: 'plan', every: 'day', run: () => this.#plan() }, ...SYSTEMS.filter(({ name }) => USED.includes(name))];
    this.#note();
  }
  /** Puts a building before everything that has not begun. */
  want(building: string): void {
    const { sites } = this.#home; planBuilding(this.#home, building); const wanted = sites.pop()!, at = sites.findIndex(({ work }) => work === 0);
    sites.splice(at < 0 ? sites.length : at, 0, wanted); this.days.at(-1)!.sites = structuredClone(sites);
  }
  next(): void { for (let i = 0; i < TICKS_PER_DAY; i++) step(this.world, this.data, [], this.#systems); this.#note(); }
  #count(id: string): number { return this.#home.buildings.filter((b) => b === id).length + this.#home.sites.filter(({ building }) => building === id).length; }
  #held = (id: string): number => toNumber(amountOf(this.#store, id));

  /**
   * The stand-in for the AI. A house when the homes are nearly full, and a storehouse when 15 days of food no longer fit. Then
   * food first: today's meal and a part of what the store is short of, 6 days in spring and 15 by winter. Mostly berries, and game
   * for a second food group. Then builders, then wood for what is on the list. Everybody else learns.
   */
  #plan(): void {
    const { data, world, choice } = this, home = this.#home, day = dayOf(world), people = toNumber(home.people), workers = workersOf(home, data);
    const meal = people * toNumber(data.defaults.people.foodPerDay), room = toNumber(roomOf(world, [home], data)('berries'));
    if (choice.houses && !home.sites.some(({ building }) => building === 'house') && toNumber(roomFor(home, data)) - people < Math.max(1, people * 0.06)) planBuilding(home, 'house');
    if (people >= 20 && meal * 15 > room * 1.5 && this.#count('storehouse') === home.buildings.filter((b) => b === 'storehouse').length) this.want('storehouse');
    const held = Object.fromEntries(FOODS.map((id) => [id, this.#held(id)])), plan: Record<string, number> = { berries: 0, game: 0, wood: 0, build: 0, learn: 0 };
    let left = workers;
    const winter = isWinter(day, data), aim = day % 60 < 5 ? 6 : 15, goal = meal * 1.05 + Math.max(0, (meal * aim - FOODS.reduce((sum, id) => sum + held[id]!, 0)) / (winter ? 30 : 10));
    const spare = FOODS.reduce((sum, id) => sum + held[id]!, 0) > meal * 4 && !winter ? Math.ceil(workers * 0.12) : 0;
    for (let brought = 0; left > spare && brought < goal; left--) {
      const open = FOODS.filter((id) => held[id]! < room * 0.95 && (id !== 'game' || this.#herd() > 200));
      if (open.length === 0) break;
      const food = open.includes('game') && (winter || held.game! < held.berries! * 0.4) ? 'game' : open[0]!, each = toNumber(yieldOn(day, data.resources.find(({ id }) => id === food)!, data)!);
      plan[food]!++; held[food]! += each; brought += each;
    }
    const known = new Set(KNOWN), prices = home.sites.filter(({ work }) => work === 0).map(({ building }) => costOf(data.buildings.find(({ id }) => id === building)!, known, data).reduce((all, { qty }) => all + toNumber(qty), 0));
    const wood = prices.reduce((a, b) => a + b, 0) - this.#held('wood'), ready = home.sites.some(({ work }) => work > 0) || (prices.length > 0 && prices[0]! <= this.#held('wood'));
    plan.build = ready ? Math.min(left, choice.builders) : 0; left -= plan.build;
    plan.wood = Math.min(left, Math.max(0, Math.ceil(wood))); left -= plan.wood; plan.learn = left;
    home.plan = [...[...FOODS, 'wood'].map((resource) => ({ kind: 'gather' as const, resource, share: fx(plan[resource]!) })), { kind: 'build', share: fx(plan.build) }, { kind: 'learn', share: fx(plan.learn) }];
  }
  #herd(): number { const row = this.world.deposits.find((d) => d.region === this.#home.regions[0] && d.resource === 'game'); return row ? toNumber(row.left) : 0; }
  #note(): void {
    const home = this.#home, { data, world } = this, day = dayOf(world), meal = toNumber(home.people) * toNumber(data.defaults.people.foodPerDay);
    this.days.push({ day, people: toNumber(home.people), room: toNumber(roomFor(home, data)), wood: this.#held('wood'), holds: toNumber(roomOf(world, [home], data)('wood')), food: FOODS.reduce((sum, id) => sum + this.#held(id), 0) / meal, hungry: home.hungryDays > 0, winter: day > 0 && isWinter(day - 1, data),
      buildings: [...home.buildings], sites: structuredClone(home.sites), jobs: Object.fromEntries(home.jobs.map((job) => [job.kind === 'gather' ? job.resource : job.kind, job.workers])) });
  }
}
