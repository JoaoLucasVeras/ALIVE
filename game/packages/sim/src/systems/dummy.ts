import { add, div, fx, mul, percent } from '../fx.ts';
import * as rng from '@alive/data/rng';
import type { World } from '../world.ts';

/**
 * Not a game rule. It stirs a few numbers with every kind of arithmetic and luck, so the
 * same-result test has something to compare until the real systems exist.
 */
export function runDummy(world: World): void {
  const stream = world.rng.events;
  world.dummy = world.dummy.map((value, slot) => {
    const decayed = mul(value, fx(0.997));
    const grown = add(decayed, div(fx(rng.int(stream, 50)), fx(slot + 3)));
    return rng.chance(stream, fx(0.05)) ? percent(grown, 90) : grown;
  });
  if (rng.chance(stream, fx(0.1))) world.dummy = rng.shuffle(stream, world.dummy);
}
