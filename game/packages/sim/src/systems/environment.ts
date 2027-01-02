import type { GameData } from '@alive/data';
import { kindsByResource, regrowth } from '../deposit.ts';
import { leftByWater, planDisasters } from '../disasters.ts';
import { enrichSoil, restSoil } from '../farmland.ts';
import { add, fx, min, mul } from '../fx.ts';
import { dayOf, isWinter } from '../season.ts';
import type { World } from '../world.ts';

/**
 * The end of nature's day: what was cut, hunted or fished grows back a little, less in winter, and soil
 * rests. On the last day of a year the droughts and floods of the next one are settled.
 */
export function runEnvironment(
  world: World,
  data: {
    deposits: GameData['deposits'];
    defaults: Pick<GameData['defaults'], 'farmland' | 'time' | 'winter' | 'disasters'>;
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
  const tomorrow = dayOf(world) + 1;
  if (tomorrow % data.defaults.time.daysPerYear === 0) planDisasters(world, tomorrow, data);
  for (const id of leftByWater(world, tomorrow)) {
    const region = world.regions[id];
    if (region) enrichSoil(region, data);
  }
}
