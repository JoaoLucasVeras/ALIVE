import { checkCommand } from '../check-command.ts';
import { guidanceOf } from '../civilisation.ts';
import type { Command, DummyCommand, GivenCommand } from '../commands.ts';
import { add } from '../fx.ts';
import type { World } from '../world.ts';

/**
 * Applies commands in the order given. Illegal commands are ignored. This is the first thing a tick
 * does, so applying commands between two ticks gives the same world as giving them to the next one.
 */
export function applyCommands(world: World, commands: readonly Command[]): void {
  for (const command of commands) {
    if (command.type === 'Dummy') applyDummy(world, command);
    else applyGiven(world, command);
  }
}

function applyGiven(world: World, command: GivenCommand): void {
  const people = world.civilisations[command.civ];
  if (!people || checkCommand(command, guidanceOf(people))) return;
  switch (command.type) {
    case 'SetFocus':
      people.focus[command.area] = command.level;
      return;
    case 'SetWayOfLife':
      people.wayOfLife[command.area] = command.choice;
      return;
    default:
      // The world has nothing for the other commands to change yet.
      return;
  }
}

function applyDummy(world: World, { slot, amount }: DummyCommand): void {
  const current = world.dummy[slot];
  if (current === undefined || !Number.isSafeInteger(amount)) return;
  // Keeps a hostile amount from pushing the number out of range.
  if (Math.abs(amount) > 1_000_000) return;
  world.dummy[slot] = add(current, amount);
}
