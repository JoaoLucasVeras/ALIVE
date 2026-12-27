// One camp on this page. Eating, births, hunger, winter and what grows back are the game's own code. What people do all
// day is a stand-in, because work, gathering, stores and building are the next steps: see `work`.
import type { GameData } from '../../../../game/packages/data/src/index.ts';
import { withFoodSetting } from '../../../../game/packages/data/src/index.ts';
import type { World } from '../../../../game/packages/sim/src/index.ts';
import { amountOf, createSettlement, createStore, createWorld, dayOf, div, fx, isWinter, mul, putIn, roomFor, step, SYSTEMS, takeFrom, takeOut, TICKS_PER_DAY, toNumber, workersOf, yieldOn } from '../../../../game/packages/sim/src/index.ts';

/** Days of food to aim for, from the three choices of the way of life (AI_DESIGN.md, section 6). */
export const PLANS = [15, 8, 4];
/** One food of each group. */
export const FOODS = ['berries', 'fish', 'wild_grain'];
export interface Choice { plan: number; foods: number }
export interface Day { day: number; people: number; food: number; hungry: boolean; winter: boolean; houses: number; fish: number; foodWorkers: number; workers: number }

export class Camp {
  readonly world: World;
  readonly data: GameData;
  readonly choice: Choice;
  readonly days: Day[] = [];
  #foodWorkers = 0;
  readonly #systems;

  constructor(design: GameData, setting: string, choice: Choice) {
    this.choice = choice;
    this.data = withFoodSetting(design, setting);
    this.world = createWorld({ seed: 6, civilisations: 1, size: 'small' }, this.data);
    this.world.stores.push(createStore(0));
    this.world.settlements.push({ ...createSettlement(0, 0, this.world.starts[0] ?? 0), people: fx(10), store: 0 });
    this.#systems = SYSTEMS.filter(({ name }) => ['eating', 'population', 'environment'].includes(name));
    this.#note();
  }

  /** One whole day. */
  next(): void {
    this.#work();
    for (let i = 0; i < TICKS_PER_DAY; i++) step(this.world, this.data, [], this.#systems);
    this.#note();
  }

  get #home() { return this.world.settlements[0]!; }
  get #store() { return this.world.stores[0]!; }
  get #fishing() { return this.world.deposits.find(({ resource }) => resource === 'fish')!; }

  /**
   * The stand-in for a day's work. As many as it takes fetch food: today's meal, and a tenth of what the store is short
   * of the plan. When the nearest fishing ground is bare they turn to the other foods. The rest cut wood, and ten wood are a house when the homes are nearly full. Food spoils at the rates of
   * the design. A storehouse has no limit here.
   */
  #work(): void {
    const { data, world } = this, home = this.#home, store = this.#store, day = dayOf(world);
    const foods = FOODS.slice(0, this.choice.foods).map((id) => data.resources.find((row) => row.id === id)!);
    for (const { id, spoilsPercentPerDay } of data.resources) if (spoilsPercentPerDay) takeOut(store, id, div(mul(amountOf(store, id), spoilsPercentPerDay), fx(100)));
    const need = mul(home.people, data.defaults.people.foodPerDay), held = () => foods.reduce((sum, { id }) => sum + amountOf(store, id), 0);
    const goal = need + Math.max(0, (need * PLANS[this.choice.plan]! - held()) / 10);
    const workers = workersOf(home, data); let brought = 0, busy = 0;
    for (; busy < workers && brought < goal; busy++) {
      const open = foods.filter(({ id }) => id !== 'fish' || this.#fishing.left >= fx(3) || foods.length === 1);
      const food = open.sort((a, b) => amountOf(store, a.id) - amountOf(store, b.id))[0]!;
      const could = yieldOn(day, food, data)!, got = food.id === 'fish' ? takeFrom(this.#fishing, could) : could;
      putIn(store, food.id, got); brought += got;
    }
    this.#foodWorkers = busy;
    putIn(store, 'wood', fx(workers - busy));
    if (roomFor(home, data) < home.people + fx(2) && amountOf(store, 'wood') >= fx(10)) { takeOut(store, 'wood', fx(10)); home.buildings.push('house'); }
  }

  #note(): void {
    const home = this.#home, day = dayOf(this.world), need = mul(home.people, this.data.defaults.people.foodPerDay);
    const food = FOODS.reduce((sum, id) => sum + amountOf(this.#store, id), 0);
    this.days.push({ day, people: toNumber(home.people), food: need ? food / need : 0, hungry: home.hungryDays > 0, winter: day > 0 && isWinter(day - 1, this.data), houses: home.buildings.length, fish: toNumber(this.#fishing.left), foodWorkers: this.#foodWorkers, workers: workersOf(home, this.data) });
  }
}
