import type { GameData } from '@alive/data';
import type { Command } from '../commands.ts';
import { goOn } from '../scouts.ts';
import type { World } from '../world.ts';

/** Everybody on the way walks on. Who is home again leaves the list. */
export function moveMovers(world: World, _: readonly Command[], data: GameData): void {
  if (!world.movers.some(({ arrives }) => arrives <= world.tick)) return;
  world.movers = world.movers.filter(
    (mover) => mover.arrives > world.tick || goOn(world, mover, data),
  );
}
