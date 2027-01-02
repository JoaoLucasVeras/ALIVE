import type { GameData } from '@alive/data';
import { div, fx, mul, sub } from '../fx.ts';
import { knowledgeIn } from '../knowledge.ts';
import { homesByStore } from '../storage.ts';
import { takeOut } from '../store.ts';
import type { World } from '../world.ts';

/**
 * After the meal a part of all stored food goes bad, more of meat than of grain. Smoke slows it, and
 * pottery halves it. The loss is rounded up, so a last crumb goes too. Food without a number in the design keeps for now.
 */
export function spoil(
  world: World,
  data: Pick<GameData, 'resources' | 'goods' | 'technologies'>,
): void {
  const perDay = new Map(
    [...data.resources, ...data.goods].map((row) => [row.id, row.spoilsPercentPerDay]),
  );
  const homes = homesByStore(world);
  for (const store of world.stores) {
    const slower = knowledgeIn(world, homes.get(store.id)?.[0]?.civ, data).spoilage;
    for (const { good, amount } of [...store.goods]) {
      const lost = mul(perDay.get(good) ?? fx(0), slower);
      const kept = div(mul(amount, sub(fx(100), lost)), fx(100));
      takeOut(store, good, sub(amount, kept));
    }
  }
}
