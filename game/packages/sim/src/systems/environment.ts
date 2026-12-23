import type { GameData } from '@alive/data';
import { kindsByResource, regrowth } from '../deposit.ts';
import { restSoil } from '../farmland.ts';
import { add, min } from '../fx.ts';
import type { World } from '../world.ts';

/** The end of nature's day: what was cut, hunted or fished grows back a little, and soil rests. */
export function runEnvironment(
  world: World,
  data: { deposits: GameData['deposits']; defaults: Pick<GameData['defaults'], 'farmland'> },
): void {
  const kinds = kindsByResource(data);
  for (const deposit of world.deposits) {
    if (deposit.left === deposit.size) continue;
    const kind = kinds.get(deposit.resource);
    if (kind) deposit.left = min(deposit.size, add(deposit.left, regrowth(deposit.size, kind)));
  }
  for (const region of world.regions) restSoil(region, data);
}
