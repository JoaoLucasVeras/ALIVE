import type { Ingredient } from '@alive/data';
import type { Fx } from './fx.ts';
import { add, fx, min, sub } from './fx.ts';

export interface Part {
  good: string;
  amount: Fx;
}

/**
 * What pays for an amount of any one of several goods, or a mix of them: what there is most of goes
 * first. The parts are less than the whole when there is too little.
 */
export function partsFor(
  { goods, qty }: Pick<Ingredient, 'goods' | 'qty'>,
  held: (good: string) => Fx,
): Part[] {
  const most = goods.map((good) => ({ good, amount: held(good) }));
  most.sort((a, b) => b.amount - a.amount || (a.good < b.good ? -1 : 1));
  let left = qty;
  return most.flatMap(({ good, amount }) => {
    const part = min(left, amount);
    left = sub(left, part);
    return part > 0 ? [{ good, amount: part }] : [];
  });
}

export const totalOf = (parts: readonly Part[]): Fx =>
  parts.reduce((sum, { amount }) => add(sum, amount), fx(0));
