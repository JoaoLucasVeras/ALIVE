import type { GameData } from '@alive/data';
import { div, fx, mul, sub } from '../fx.ts';
import { homesByStore, knows, POTTERY } from '../storage.ts';
import { takeOut } from '../store.ts';
import type { World } from '../world.ts';

/**
 * After the meal a part of all stored food goes bad, more of meat than of grain. Pottery halves it. The
 * loss is rounded up, so a last crumb goes too. Food without a number in the design keeps for now.
 */
export function spoil(
  world: World,
  { resources, goods, defaults }: Pick<GameData, 'resources' | 'goods' | 'defaults'>,
): void {
  const perDay = new Map([...resources, ...goods].map((row) => [row.id, row.spoilsPercentPerDay]));
  const homes = homesByStore(world);
  for (const store of world.stores) {
    const pots = knows(world, homes.get(store.id) ?? [], POTTERY);
    const slower = pots ? defaults.storage.potterySpoilageMultiplier : fx(1);
    for (const { good, amount } of [...store.goods]) {
      const lost = mul(perDay.get(good) ?? fx(0), slower);
      const kept = div(mul(amount, sub(fx(100), lost)), fx(100));
      takeOut(store, good, sub(amount, kept));
    }
  }
}
