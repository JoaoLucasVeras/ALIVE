import type { Fx } from './fx.ts';
import { add, fx, min, sub } from './fx.ts';

/** What one place holds, or several that share it by road. */
export interface Store {
  id: number;
  /** Resources and goods by id, sorted. What runs out is taken off the list. */
  goods: { good: string; amount: Fx }[];
}

export function createStore(id: number): Store {
  return { id, goods: [] };
}

export function amountOf({ goods }: Store, good: string): Fx {
  return goods.find((held) => held.good === good)?.amount ?? fx(0);
}

export function putIn({ goods }: Store, good: string, amount: Fx): void {
  if (amount < 0) throw new RangeError(`Cannot put in less than nothing: ${amount}`);
  if (amount === 0) return;
  const at = goods.findIndex((held) => held.good >= good);
  const held = goods[at];
  if (held?.good === good) held.amount = add(held.amount, amount);
  else goods.splice(at < 0 ? goods.length : at, 0, { good, amount });
}

/** Takes from a store and says how much there was to take: less than wanted when it runs out. */
export function takeOut({ goods }: Store, good: string, wanted: Fx): Fx {
  if (wanted < 0) throw new RangeError(`Cannot take less than nothing: ${wanted}`);
  const at = goods.findIndex((held) => held.good === good);
  const held = goods[at];
  if (!held) return fx(0);
  const taken = min(held.amount, wanted);
  held.amount = sub(held.amount, taken);
  if (held.amount === 0) goods.splice(at, 1);
  return taken;
}
