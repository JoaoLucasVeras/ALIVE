import type { GameData, Ingredient, Recipe } from '@alive/data';
import { costOf } from '../construction.ts';
import { dayOfWork, placesIn, workPerBatch } from '../crafting.ts';
import type { Fx } from '../fx.ts';
import { add, div, fx, max, min, mul, SCALE, sub } from '../fx.ts';
import type { Job } from '../jobs.ts';
import { partsFor, totalOf } from '../materials.ts';
import type { Look } from './look.ts';

/** Work that somebody can do today, and how many people are of use there. */
export interface Task {
  job: Job;
  /** Goes down as people are sent there. */
  most: number;
}

/** What has to be done for something, working backward from it. */
export interface Steps {
  /** What can be done today, what comes first in front. */
  tasks: Task[];
  /** Buildings that go up for it, one entry for each. */
  buildings: string[];
  /** Materials there are too few of. */
  waitsFor: string[];
}

/** How many times `part` goes into `whole`, rounded up. */
export function timesInto(whole: Fx, part: Fx): number {
  const rest = whole % part;
  return (whole - rest) / part + (rest > 0 ? 1 : 0);
}

/**
 * The goods of a place while it plans its day. Who plans first sets aside what it needs, and the next
 * one sees only what is left. It asks "what is missing for this?" until the answer is something that
 * can be done today. The design data has no endless chains, so this always ends.
 */
export class Supplies {
  readonly #look: Look;
  readonly #data: GameData;
  readonly #aside = new Map<string, Fx>();
  /** Sites on the list of the place that no goal has asked for yet. */
  readonly #sites: Look['home']['sites'];

  constructor(look: Look, data: GameData) {
    this.#look = look;
    this.#data = data;
    this.#sites = [...look.home.sites];
  }

  /** What it takes to get this much of something that is not there yet. */
  obtain({ goods, qty }: Pick<Ingredient, 'goods' | 'qty'>): Steps {
    const parts = partsFor({ goods, qty }, (good) => this.#free(good));
    for (const { good, amount } of parts) this.#setAside(good, amount);
    const missing = sub(qty, totalOf(parts));
    if (missing === 0) return { tasks: [], buildings: [], waitsFor: [] };
    const source = this.#look.sources.find(({ resource }) => goods.includes(resource.id));
    if (source) {
      const { resource, each } = source;
      const job = { kind: 'gather', resource: resource.id } as const;
      return {
        tasks: each > 0 ? [{ job, most: timesInto(missing, each) }] : [],
        buildings: [],
        waitsFor: [resource.id],
      };
    }
    const recipe = this.#recipeFor(goods);
    // Nobody here can get it, so it stays missing.
    if (!recipe) return { tasks: [], buildings: [], waitsFor: [...goods].sort() };
    return this.#make(recipe, missing);
  }

  /** What it takes to put up one more building of a kind. */
  build(building: string): Steps {
    const { home, known, buildRate } = this.#look;
    const kind = this.#data.buildings.find(({ id }) => id === building);
    if (!kind) throw new RangeError(`No such building: ${building}`);
    const at = this.#sites.findIndex((site) => site.building === building);
    const [site] = at < 0 ? [] : this.#sites.splice(at, 1);
    const done = site?.work ?? fx(0);
    const cost = done > 0 ? [] : costOf(kind, known, this.#data);
    const steps = together(cost.map((material) => this.obtain(material)));
    const { buildersPerBuilding } = this.#data.defaults.construction;
    const most = Math.min(buildersPerBuilding, timesInto(sub(kind.days, done), buildRate));
    if (steps.waitsFor.length === 0) steps.tasks.unshift({ job: { kind: 'build' }, most });
    // A workshop that goes up for a material is on the way to this one, and comes before it.
    return { ...steps, buildings: home.civ === null ? [] : [...steps.buildings, building] };
  }

  /** Whether people could make this, if they went about it from the beginning. */
  canGet(good: string): boolean {
    return (
      this.#look.sources.some(({ resource }) => resource.id === good) ||
      this.#recipeFor([good]) !== undefined
    );
  }

  #make(recipe: Recipe, missing: Fx): Steps {
    const { home, known, rate } = this.#look;
    const places = placesIn(home, recipe.building, this.#data);
    if (places === 0 && !recipe.byHand) return this.build(recipe.building);
    const whole = workPerBatch(recipe, this.#data) ?? fx(0);
    const begun = home.making.find((row) => row.recipe === recipe.id)?.work ?? fx(0);
    const batches = timesInto(missing, recipe.qty);
    const fresh = batches - (begun > 0 ? 1 : 0);
    const inputs = this.#wayFor(recipe)?.inputs ?? [];
    // How many batches the store can pay for now. The rest waits for materials.
    const ready = inputs.reduce((least, { goods, qty }) => {
      const free = goods.reduce((sum, good) => add(sum, this.#free(good)), fx(0));
      return Math.min(least, Math.trunc(div(free, qty) / SCALE));
    }, fresh);
    const steps = together(
      fresh > 0
        ? inputs.map(({ goods, qty }) => this.obtain({ goods, qty: mul(qty, fx(fresh)) }))
        : [],
    );
    const work = sub(mul(whole, fx(ready + batches - fresh)), begun);
    // Somebody without a place in the building is slower, where the work can be done by hand at all.
    const each = mul(dayOfWork(1, places > 0 ? 1 : 0, recipe, this.#data), rate);
    const hands = work > 0 && each > 0 ? timesInto(work, each) : 0;
    const most = known.has(recipe.technology) && places > 0 ? Math.min(places, hands) : hands;
    if (most > 0) steps.tasks.unshift({ job: { kind: 'craft', recipe: recipe.id }, most });
    return steps;
  }

  /** The first good of these that people know how to make, and can get everything for. */
  #recipeFor(goods: readonly string[]): Recipe | undefined {
    const { known } = this.#look;
    const { recipes, buildings } = this.#data;
    return recipes.find((recipe) => {
      const { makes, technology, building, byHand } = recipe;
      if (!goods.includes(makes) || !known.has(technology)) return false;
      if (workPerBatch(recipe, this.#data) === null) return false;
      const shop = buildings.find(({ id }) => id === building)?.technology ?? null;
      return (byHand || shop === null || known.has(shop)) && this.#wayFor(recipe) !== undefined;
    });
  }

  #wayFor({ ways }: Recipe): Recipe['ways'][number] | undefined {
    const { known, held } = this.#look;
    const isThere = ({ goods, qty }: Ingredient): boolean =>
      goods.some((good) => held(good) >= qty || this.canGet(good));
    return ways.find(
      ({ technology, inputs }) =>
        (technology === null || known.has(technology)) && inputs.every(isThere),
    );
  }

  #free(good: string): Fx {
    return max(fx(0), sub(this.#look.held(good), this.#aside.get(good) ?? fx(0)));
  }

  #setAside(good: string, amount: Fx): void {
    this.#aside.set(good, add(this.#aside.get(good) ?? fx(0), min(amount, this.#free(good))));
  }
}

/** Several things that are all needed. */
export function together(all: readonly Steps[]): Steps {
  return {
    tasks: all.flatMap(({ tasks }) => tasks),
    buildings: all.flatMap(({ buildings }) => buildings),
    waitsFor: [...new Set(all.flatMap(({ waitsFor }) => waitsFor))].sort(),
  };
}
