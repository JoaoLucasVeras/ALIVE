import type { Deposit as DepositKind, GameData } from '@alive/data';
import * as rng from '@alive/data/rng';
import type { Civilisation } from './civilisation.ts';
import type { Fx } from './fx.ts';
import { add, div, fx, min, mul, SCALE, sub } from './fx.ts';
import type { Region } from './region.ts';

/** One thing a region holds that runs down as people use it, such as its forest. */
export interface Deposit {
  /** Counts up from 0. Sorted by region, then by resource, so both orders agree. */
  id: number;
  region: number;
  resource: string;
  /** What is left now. */
  left: Fx;
  /** What it held at first. It never grows past this. */
  size: Fx;
}

/**
 * The deposits of a new world, all full. Resources that the design gives no deposit, such as clay,
 * never run out and get none. Each resource has luck of its own.
 */
export function createDeposits(
  regions: readonly Region[],
  data: Pick<GameData, 'deposits'>,
  seed: number,
): Deposit[] {
  const kinds = kindsByResource(data);
  const lucks = new Map(
    [...kinds.keys()].map((id) => [id, rng.createStream(seed, `deposit ${id}`)]),
  );
  const deposits: Deposit[] = [];
  for (const { id: region, resources } of regions) {
    // Sorted here too, because a map made by hand may not be.
    for (const resource of [...resources].sort()) {
      const kind = kinds.get(resource);
      const luck = lucks.get(resource);
      if (!kind || !luck) continue;
      const { min: least, max: most } = kind.size;
      // Whole units, every size between the two equally likely.
      const more = rng.int(luck, Math.trunc((most - least) / SCALE) + 1);
      const size = add(least, fx(more));
      deposits.push({ id: deposits.length, region, resource, left: size, size });
    }
  }
  return deposits;
}

/** The kind of deposit each resource is, by the resource's id. */
export function kindsByResource({
  deposits,
}: Pick<GameData, 'deposits'>): ReadonlyMap<string, DepositKind> {
  return new Map(deposits.flatMap((kind) => kind.resources.map((id) => [id, kind] as const)));
}

/** Everything one region holds, in order of resource. */
export function depositsIn(world: { deposits: readonly Deposit[] }, region: number): Deposit[] {
  const { deposits } = world;
  let low = 0;
  let high = deposits.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if ((deposits[middle]?.region ?? region) < region) low = middle + 1;
    else high = middle;
  }
  let end = low;
  while (deposits[end]?.region === region) end++;
  return deposits.slice(low, end);
}

/** Takes from a deposit and says how much there was to take: less than wanted when it runs dry. */
export function takeFrom(deposit: Deposit, wanted: Fx): Fx {
  if (wanted < 0) throw new RangeError(`Cannot take less than nothing: ${wanted}`);
  const taken = min(deposit.left, wanted);
  deposit.left = sub(deposit.left, taken);
  return taken;
}

/** How much of a deposit comes back each day. Nothing for stone, ore, coal and oil. */
export function regrowth(size: Fx, kind: Pick<DepositKind, 'regrowsPercentPerDay'>): Fx {
  return div(mul(size, kind.regrowsPercentPerDay), fx(100));
}

/**
 * Whether a people can see a resource on the map. Ore, coal and oil stay hidden until it knows the
 * technology that shows them. `region.resources` lists hidden ones too, so ask before showing it.
 */
export function canFind(
  civilisation: Pick<Civilisation, 'technologies'>,
  resource: string,
  { deposits }: Pick<GameData, 'deposits'>,
): boolean {
  const revealedBy = deposits.find((kind) => kind.resources.includes(resource))?.revealedBy;
  return !revealedBy || civilisation.technologies.includes(revealedBy);
}
