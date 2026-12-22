import { distance } from '@alive/hex';
import type { Terrain } from '@alive/mapgen';
import { mainTerrain } from '@alive/mapgen';
import { add, fx, rng } from '@alive/sim';
import type { Ground } from '../ground.ts';
import type { Mover, TestWorld } from '../test-world.ts';

/** How hard each kind of land is to cross. Chosen for the test. */
const COST: Record<Terrain, number> = {
  sea: 3,
  lake: 3,
  plains: 2,
  forest: 3,
  hills: 3,
  mountain: 7,
  wetland: 3,
  desert: 3,
  tundra: 3,
};

/** Stand-in for movers: everyone walks each tick, delivers, and finds the way to a new goal. */
export function moveAll(world: TestWorld, ground: Ground): void {
  for (const mover of world.movers) {
    const here = world.regions[mover.route[mover.at] ?? 0];
    if (!here) continue;
    // About two regions a day over plains.
    mover.progress = add(mover.progress, fx(0.2));
    if (mover.progress < COST[mainTerrain(here)] * 500) continue;
    mover.progress = fx(0);
    mover.at += 1;
    if (mover.at >= mover.route.length - 1) arrive(world, ground, mover);
  }
}

function arrive(world: TestWorld, ground: Ground, mover: Mover): void {
  const here = mover.route[mover.route.length - 1] ?? 0;
  const home = world.settlements[mover.home];
  const store = home && world.stores[home.store];
  if (!home || !store) return;
  const luck = world.rng.events;
  let goal = home.region;
  if (mover.kind === 'scout') {
    goal = rng.int(luck, world.regions.length);
  } else if (here === home.region) {
    // One caravan in four goes abroad.
    const abroad = rng.chance(luck, fx(0.25));
    const others = world.settlements.filter((s) =>
      abroad ? s.civ >= 0 && s.civ !== mover.civ : s.civ === mover.civ && s.id !== home.id,
    );
    if (others.length > 0) goal = rng.pick(luck, others).region;
    mover.good = rng.int(luck, store.amounts.length);
  } else {
    store.amounts[mover.good] = add(store.amounts[mover.good] ?? fx(0), mover.cargo);
  }
  mover.route = findWay(ground, here, goal);
  mover.at = 0;
}

/** The cheapest way between two regions (A* with a binary heap). Ties go to the lower id. */
export function findWay(ground: Ground, from: number, to: number): number[] {
  const { near, terrain, cells } = ground;
  const end = cells[to];
  if (!end) return [from];
  const guess = (id: number): number => distance(cells[id] ?? end, end) * 2;
  const cost = new Array<number>(near.length).fill(-1);
  const back = new Array<number>(near.length).fill(-1);
  // Each entry is one number: the estimated cost, then the region.
  const wide = near.length;
  const heap = [guess(from) * wide + from];
  cost[from] = 0;
  while (heap.length > 0) {
    const entry = pop(heap);
    const id = entry % wide;
    const paid = cost[id] ?? 0;
    if ((entry - id) / wide > paid + guess(id)) continue;
    if (id === to) break;
    for (const next of near[id] ?? []) {
      const total = paid + COST[terrain[next] ?? 'plains'];
      const known = cost[next] ?? -1;
      if (known >= 0 && known <= total) continue;
      cost[next] = total;
      back[next] = id;
      push(heap, (total + guess(next)) * wide + next);
    }
  }
  const way = [to];
  for (let at = to; at !== from && (back[at] ?? -1) >= 0;) {
    at = back[at] ?? from;
    way.push(at);
  }
  return way.reverse();
}

function push(heap: number[], value: number): void {
  let i = heap.length;
  heap.push(value);
  while (i > 0) {
    const parent = (i - 1) >> 1;
    const above = heap[parent] ?? 0;
    if (above <= value) break;
    heap[i] = above;
    i = parent;
  }
  heap[i] = value;
}

function pop(heap: number[]): number {
  const top = heap[0] ?? 0;
  const last = heap.pop() ?? 0;
  if (heap.length === 0) return top;
  let i = 0;
  for (;;) {
    let child = 2 * i + 1;
    if (child >= heap.length) break;
    if (child + 1 < heap.length && (heap[child + 1] ?? 0) < (heap[child] ?? 0)) child += 1;
    const below = heap[child] ?? 0;
    if (below >= last) break;
    heap[i] = below;
    i = child;
  }
  heap[i] = last;
  return top;
}
