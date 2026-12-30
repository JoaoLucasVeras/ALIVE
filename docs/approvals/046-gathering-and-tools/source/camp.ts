// One camp on this page. Who gets which job, tools, gathering, eating and what grows back are the game's own code. Two things
// are stand-ins, because they are later steps: who plans the day (`plan`, item 55) and making the tools (`knap`, item 46).
import type { GameData } from '../../../../game/packages/data/src/index.ts';
import type { System, World } from '../../../../game/packages/sim/src/index.ts';
import { add, amountOf, createSettlement, createStore, createWorld, dayOf, div, fx, isWinter, mul, putIn, step, SYSTEMS, takeOut, TICKS_PER_DAY, toNumber, workersOf } from '../../../../game/packages/sim/src/index.ts';

/** The numbers of flint tools: how much faster, how many days they last, and how many come out of one batch. */
export interface Flint { faster: number; days: number; batch: number }
export const KINDS: Record<string, Flint> = { now: { faster: 1.25, days: 30, batch: 1 }, two: { faster: 1.25, days: 30, batch: 2 }, strong: { faster: 1.5, days: 30, batch: 1 } };
export interface Choice { people: number; food: 'berries' | 'both'; flint: string }
export interface Day { day: number; rate: number; food: number; wood: number; hides: number; tools: number; made: number; forest: number; herd: number; hungry: boolean; jobs: Record<string, number> }

const GROW_OR_EAT = ['labour', 'tools', 'gathering', 'eating', 'population', 'environment'];

export class Camp {
  readonly world: World;
  readonly data: GameData;
  readonly choice: Choice;
  readonly days: Day[] = [];
  /** Whether this camp still makes tools. It may be changed while the days go by. */
  makesTools: boolean;
  #bench = fx(0);
  #made = 0;
  #cut = fx(0);
  readonly #systems: System[];

  constructor(design: GameData, choice: Choice, makesTools: boolean) {
    this.choice = choice; this.makesTools = makesTools;
    const { faster, days } = KINDS[choice.flint]!;
    this.data = { ...design, tools: design.tools.map((tier) => (tier.id === 'flint' ? { ...tier, workMultiplier: fx(faster), lifetimeDays: fx(days) } : tier)) };
    this.world = createWorld({ seed: 6, civilisations: 1, size: 'small' }, this.data);
    const need = ['berries', 'game', 'stone', 'wood'], here = this.world.regions.find(({ resources }) => need.every((id) => resources.includes(id)))!;
    this.world.stores.push(createStore(0));
    putIn(this.#store, 'berries', mul(fx(choice.people * 15), this.data.defaults.people.foodPerDay));
    // Every home is full, so nobody is born, and both camps keep the same number of people.
    this.world.settlements.push({ ...createSettlement(0, 0, here.id), people: fx(choice.people), store: 0, buildings: Array.from({ length: (choice.people - 10) / 5 }, () => 'house') });
    const own = SYSTEMS.filter(({ name }) => GROW_OR_EAT.includes(name)), after = own.findIndex(({ name }) => name === 'gathering') + 1;
    this.#systems = [{ name: 'plan', every: 'day', run: () => this.#plan() }, ...own.slice(0, after), { name: 'knap', every: 'day', run: () => this.#knap() }, ...own.slice(after)];
    this.#note();
  }

  /** One whole day. */
  next(): void {
    const wood = amountOf(this.#store, 'wood');
    for (let i = 0; i < TICKS_PER_DAY; i++) step(this.world, this.data, [], this.#systems);
    // Wood that went into tools is not counted as brought home.
    this.#cut = add(this.#cut, fx((amountOf(this.#store, 'wood') - wood) / 1000));
    this.#note();
  }

  get #home() { return this.world.settlements[0]!; }
  get #store() { return this.world.stores[0]!; }
  #left(resource: string): number { const row = this.world.deposits.find((d) => d.region === this.#home.regions[0] && d.resource === resource); return row ? toNumber(row.left) : 0; }
  #food(): number { return amountOf(this.#store, 'berries') + amountOf(this.#store, 'game'); }

  /**
   * The stand-in for the AI. First as many food workers as it takes: today's meal, and a tenth of what the store is short of
   * 15 days. Then stone and knapping, to keep tools for 15 days (AI_DESIGN.md, section 4). When tools run out within 5 days
   * and there is food for 5, tools come first. Everybody else cuts wood.
   */
  #plan(): void {
    const { data, world, choice } = this, home = this.#home, store = this.#store, winter = isWinter(dayOf(world), data), workers = workersOf(home, data);
    const meal = mul(home.people, data.defaults.people.foodPerDay), goal = meal + Math.max(0, (meal * 15 - this.#food()) / 10);
    const plan: Record<string, number> = { berries: 0, game: 0, stone: 0, knap: 0, wood: 0 };
    let left = workers;
    const tools = (): void => {
      const short = toNumber(fx(workers)) * (15 / KINDS[choice.flint]!.days) - toNumber(amountOf(store, 'flint_tools'));
      const hands = Math.min(left, Math.max(0, Math.ceil(short / 3)));
      const batches = Math.floor(Math.min(toNumber(amountOf(store, 'stone')), toNumber(amountOf(store, 'wood'))));
      plan.knap = Math.min(hands, batches * 2); left -= plan.knap;
      if (short > 0 && amountOf(store, 'stone') < fx(2) && left > 0) { plan.stone = Math.min(left, Math.ceil(workers / 12)); left -= plan.stone; }
    };
    const daysOfTools = (toNumber(amountOf(store, 'flint_tools')) * KINDS[choice.flint]!.days) / workers, danger = daysOfTools < 5 && this.#food() >= meal * 5;
    if (this.makesTools && danger) tools();
    for (let brought = 0; left > 0 && brought < goal; left--) {
      const hunt = choice.food === 'both' && this.#left('game') > 20 && (winter || plan.game! < plan.berries!);
      plan[hunt ? 'game' : 'berries']!++; brought += (hunt ? 800 * (winter ? 0.5 : 1) : 1200 * (winter ? 0.25 : 1)) * toNumber(home.workRate);
    }
    if (this.makesTools && !danger) tools();
    plan.wood = left;
    home.plan = [...(['berries', 'game', 'stone', 'wood'] as const).map((resource) => ({ kind: 'gather' as const, resource, share: fx(plan[resource]!) })), { kind: 'craft', building: 'knappers_hut', share: fx(plan.knap!) }];
  }

  /** The stand-in for crafting: a batch takes one worker two days, less with tools, and one stone and one wood. */
  #knap(): void {
    const hands = this.#home.jobs.find(({ kind }) => kind === 'craft')?.workers ?? 0, store = this.#store;
    this.#bench = add(this.#bench, div(mul(fx(hands), this.#home.workRate), fx(2)));
    while (this.#bench >= 1000 && amountOf(store, 'stone') >= 1000 && amountOf(store, 'wood') >= 1000) {
      takeOut(store, 'stone', fx(1)); takeOut(store, 'wood', fx(1)); this.#bench = fx((this.#bench - 1000) / 1000);
      const { batch } = KINDS[this.choice.flint]!; putIn(store, 'flint_tools', fx(batch)); this.#made += batch;
    }
  }

  #note(): void {
    const home = this.#home, store = this.#store, meal = mul(home.people, this.data.defaults.people.foodPerDay);
    const jobs = Object.fromEntries(home.jobs.map((job) => [job.kind === 'gather' ? job.resource : job.kind, job.workers]));
    this.days.push({ day: dayOf(this.world), rate: toNumber(home.workRate), food: this.#food() / meal, wood: toNumber(this.#cut), hides: toNumber(amountOf(store, 'hides')), tools: toNumber(amountOf(store, 'flint_tools')), made: this.#made, forest: this.#left('wood'), herd: this.#left('game'), hungry: home.hungryDays > 0, jobs });
  }
}
