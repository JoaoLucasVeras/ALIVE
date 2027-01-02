import type { GameData } from '@alive/data';
import type { Command } from '../commands.ts';
import type { Mover } from '../mover.ts';
import { goOn } from '../scouts.ts';
import { goOnToSettle } from '../settling.ts';
import type { World } from '../world.ts';

/** Everybody on the way walks on. Who has arrived leaves the list. */
export function moveMovers(world: World, _: readonly Command[], data: GameData): void {
  if (!world.movers.some(({ arrives }) => arrives <= world.tick)) return;
  world.movers = world.movers.filter(
    (mover) => mover.arrives > world.tick || walkOn(world, mover, data),
  );
}

const walkOn = (world: World, mover: Mover, data: GameData): boolean =>
  mover.kind === 'scout' ? goOn(world, mover, data) : goOnToSettle(world, mover, data);
