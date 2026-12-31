import type { GameData, Ingredient, Recipe } from '@alive/data';
import type { Making, Stopped } from '../crafting.ts';
import { dayOfWork, placesIn, workPerBatch } from '../crafting.ts';
import type { Fx } from '../fx.ts';
import { add, fx, min, mul, sub } from '../fx.ts';
import type { StoreWithRoom } from '../storage.ts';
import { spaceFor, storesWithRoom } from '../storage.ts';
import type { Store } from '../store.ts';
import { amountOf, putIn, takeOut } from '../store.ts';
import type { World } from '../world.ts';

/**
 * Crafters turn materials into goods, one batch after another. The materials of a batch are taken when
 * it begins, and the goods are there when its work is done, so a batch that has begun always gets
 * finished. Who cannot go on does nothing for the rest of the day, and `stopped` says why.
 */
export function craft(world: World, data: GameData): void {
  const recipes = new Map(
    data.recipes.map((row) => [row.id, { ...row, whole: workPerBatch(row, data) }]),
  );
  const known = new Map(world.civilisations.map((row) => [row.id, new Set(row.technologies)]));
  const stores = storesWithRoom(world, data);
  for (const home of world.settlements) {
    const shared = home.store === null ? undefined : stores.get(home.store);
    if (!shared) continue;
    const crafters = new Map(
      home.jobs.flatMap((job) => (job.kind === 'craft' ? [[job.recipe, job.workers]] : [])),
    );
    // What was begun before may still wait for room, also when nobody makes it today.
    const begun = new Map(home.making.map((row) => [row.recipe, row.work]));
    // Independent peoples know nothing yet.
    const technologies = (home.civ === null ? undefined : known.get(home.civ)) ?? new Set();
    const places = new Map<string, number>();
    const making: Making[] = [];
    // In the order of the plan, so the most important work gets the first places and materials.
    for (const id of new Set([...crafters.keys(), ...begun.keys()])) {
      const recipe = recipes.get(id);
      if (!recipe) throw new RangeError(`No such recipe: ${id}`);
      const workers = crafters.get(id) ?? 0;
      const free = places.get(recipe.building) ?? placesIn(home, recipe.building, data);
      places.set(recipe.building, Math.max(0, free - workers));
      const row: Making = { recipe: id, work: begun.get(id) ?? fx(0), stopped: null };
      row.stopped = work(home.workRate, technologies, shared, row, recipe, workers, free, data);
      if (workers > 0 || row.work > 0) making.push(row);
    }
    home.making = making.sort((a, b) => (a.recipe < b.recipe ? -1 : 1));
  }
}

/** One day of work on one good. Says why somebody had nothing to do. */
function work(
  workRate: Fx,
  known: ReadonlySet<string>,
  { store, room }: StoreWithRoom,
  row: Making,
  recipe: Recipe & { whole: Fx | null },
  workers: number,
  places: number,
  data: GameData,
): Stopped | null {
  const { whole } = recipe;
  if (whole === null || !known.has(recipe.technology)) return { why: 'technology' };
  const ways = recipe.ways.filter(({ technology }) => technology === null || known.has(technology));
  let left = mul(dayOfWork(workers, places, recipe, data), workRate);
  for (;;) {
    if (row.work >= whole) {
      if (spaceFor(store, recipe.makes, room) < recipe.qty) return { why: 'full' };
      putIn(store, recipe.makes, recipe.qty);
      row.work = fx(0);
    }
    if (left === 0) break;
    if (row.work === 0) {
      const missing = takeMaterials(store, ways);
      if (missing.length > 0) return { why: 'materials', missing };
    }
    const done = min(left, sub(whole, row.work));
    row.work = add(row.work, done);
    left = sub(left, done);
  }
  return workers > places && !recipe.byHand ? { why: 'building' } : null;
}

/** Takes the materials of one batch, the first way that is possible. Otherwise says what is missing. */
function takeMaterials(store: Store, ways: Recipe['ways']): string[][] {
  const short = ({ goods, qty }: Ingredient): boolean =>
    goods.reduce((sum, good) => add(sum, amountOf(store, good)), fx(0)) < qty;
  const way = ways.find(({ inputs }) => !inputs.some(short));
  if (!way) return (ways[0]?.inputs ?? []).filter(short).map(({ goods }) => [...goods]);
  for (const { goods, qty } of way.inputs) takeAnyOf(store, goods, qty);
  return [];
}

/** Where any of several goods will do, what there is most of goes first. */
function takeAnyOf(store: Store, goods: readonly string[], qty: Fx): void {
  const held = goods.map((good) => ({ good, amount: amountOf(store, good) }));
  held.sort((a, b) => b.amount - a.amount || (a.good < b.good ? -1 : 1));
  held.reduce((wanted, { good }) => sub(wanted, takeOut(store, good, wanted)), qty);
}
