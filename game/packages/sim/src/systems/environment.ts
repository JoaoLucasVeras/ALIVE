import type { GameData } from '@alive/data';
import { kindsByResource, regrowth } from '../deposit.ts';
import { restSoil } from '../farmland.ts';
import { add, fx, min, mul } from '../fx.ts';
import { dayOf, isWinter } from '../season.ts';
import type { World } from '../world.ts';

/** The end of nature's day: what was cut, hunted or fished grows back a little, less in winter, and soil rests. */
export function runEnvironment(
  world: World,
  data: {
    deposits: GameData['deposits'];
    defaults: Pick<GameData['defaults'], 'farmland' | 'time' | 'winter'>;
  },
): void {
  const kinds = kindsByResource(data);
  const growing = isWinter(dayOf(world), data) ? data.defaults.winter.regrowthMultiplier : fx(1);
  for (const deposit of world.deposits) {
    if (deposit.left === deposit.size) continue;
    const kind = kinds.get(deposit.resource);
    if (!kind) continue;
    const back = mul(regrowth(deposit.size, kind), growing);
    deposit.left = min(deposit.size, add(deposit.left, back));
  }
  for (const region of world.regions) restSoil(region, data);
}
