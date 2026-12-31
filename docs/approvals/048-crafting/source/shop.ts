// The workshop on this page. Crafting, jobs, the store and its room are the game's own code. Stand-ins for later steps: who sends
// people to work (item 55), who builds (item 47), and the materials, which arrive by themselves instead of being gathered.
import type { GameData, Recipe } from '../../../../game/packages/data/src/index.ts';
import type { Settlement, Stopped, Store, System, World } from '../../../../game/packages/sim/src/index.ts';
import { amountOf, createSettlement, createWorld, dayOfWork, fx, min, openStore, placesIn, putIn, roomOf, spaceFor, step, SYSTEMS, TICKS_PER_DAY, toNumber, workPerBatch } from '../../../../game/packages/sim/src/index.ts';

export interface Choice { recipe: string; people: number; buildings: number; places: number; tools: number; supply: number }
export interface Day { day: number; made: number; stock: number; work: number; stopped: Stopped | null; inside: number; outside: number; materials: { goods: string[]; left: number }[] }
/** Everybody in the village. The page chooses how many of the 60 workers craft; the rest do other work. */
const PEOPLE = 100, WORKERS = 60, USED = ['labour', 'crafting', 'stores'];
const eraOf = (data: GameData, { technology }: Recipe): string => data.technologies.find(({ id }) => id === technology)!.era;
/** All Stone and Bronze recipes, and what can be made by hand. */
export const offered = (data: GameData): Recipe[] => data.recipes.filter((row) => ['stone', 'bronze'].includes(eraOf(data, row)) || row.byHand);

export class Shop {
  readonly world: World; readonly data: GameData; readonly days: Day[] = []; readonly recipe: Recipe; readonly whole: number;
  readonly #home: Settlement; readonly #store: Store; #choice!: Choice; readonly #systems: System[];
  constructor(design: GameData, choice: Choice) {
    this.data = { ...design, defaults: { ...design.defaults, crafting: { ...design.defaults.crafting, workersPerBuilding: choice.places } } };
    this.recipe = design.recipes.find(({ id }) => id === choice.recipe)!; this.whole = toNumber(workPerBatch(this.recipe, this.data)!);
    this.world = createWorld({ seed: 5, civilisations: 1, size: 'small' }, this.data);
    this.world.civilisations[0]!.technologies = design.technologies.map(({ id }) => id);
    this.#home = { ...createSettlement(0, 0, 500), people: fx(PEOPLE) }; this.world.settlements.push(this.#home); this.#store = openStore(this.world, this.#home);
    this.#systems = [...SYSTEMS.filter(({ name }) => USED.includes(name))]; this.choose(choice); this.#bring(8); this.#note(0);
  }
  /** What the buttons say counts from the next day. */
  choose(choice: Choice): void {
    this.#choice = { ...choice }; const { recipe, people, buildings, tools } = choice;
    this.#home.buildings = ['storehouse', ...Array.from({ length: buildings }, () => this.recipe.building)]; this.#home.workRate = fx(tools);
    this.#home.plan = [{ kind: 'craft', recipe, share: fx(people) }, { kind: 'learn', share: fx(WORKERS - people) }];
  }
  /** Materials for so many batches, as far as there is room. Where any of several will do, the first one comes. */
  #bring(batches: number): void {
    const room = roomOf(this.world, [this.#home], this.data);
    for (const { goods, qty } of this.recipe.ways[0]!.inputs) putIn(this.#store, goods[0]!, min(fx(batches * toNumber(qty)), spaceFor(this.#store, goods[0]!, room)));
  }
  next(): void {
    this.#bring(this.#choice.supply); const before = amountOf(this.#store, this.recipe.makes);
    for (let i = 0; i < TICKS_PER_DAY; i++) step(this.world, this.data, [], this.#systems);
    this.#note(toNumber(amountOf(this.#store, this.recipe.makes)) - toNumber(before));
  }
  /** What everybody could make in a day if nothing were ever short. */
  get most(): number { const { people, tools } = this.#choice; return (toNumber(dayOfWork(people, placesIn(this.#home, this.recipe.building, this.data), this.recipe, this.data)) * tools * toNumber(this.recipe.qty)) / this.whole; }
  #note(made: number): void {
    const { people } = this.#choice, places = placesIn(this.#home, this.recipe.building, this.data), row = this.#home.making[0], inside = Math.min(people, places);
    this.days.push({ day: this.days.length, made, stock: toNumber(amountOf(this.#store, this.recipe.makes)), work: toNumber(row?.work ?? fx(0)), stopped: row?.stopped ?? null, inside, outside: people - inside,
      materials: this.recipe.ways[0]!.inputs.map(({ goods }) => ({ goods, left: goods.reduce((sum, good) => sum + toNumber(amountOf(this.#store, good)), 0) })) });
  }
}
