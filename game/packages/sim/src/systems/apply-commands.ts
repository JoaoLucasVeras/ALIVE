import type { Command } from '../commands.ts';
import { add } from '../fx.ts';
import type { World } from '../world.ts';

/**
 * Applies commands in the order given. Illegal commands are ignored. This is the first thing a tick
 * does, so applying commands between two ticks gives the same world as giving them to the next one.
 */
export function applyCommands(world: World, commands: readonly Command[]): void {
  for (const command of commands) {
    // The world has nothing for the player's commands to change yet.
    if (command.type !== 'Dummy') continue;
    const current = world.dummy[command.slot];
    if (current === undefined || !Number.isSafeInteger(command.amount)) continue;
    // Keeps a hostile amount from pushing the number out of range.
    if (Math.abs(command.amount) > 1_000_000) continue;
    world.dummy[command.slot] = add(current, command.amount);
  }
}
