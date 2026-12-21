import type { Command } from './commands.ts';
import type { System } from './system.ts';
import { SYSTEMS } from './systems/index.ts';
import type { World } from './world.ts';

export const TICKS_PER_DAY = 20;

/** Moves the world forward by one tick. Changes `world` itself. */
export function step(
  world: World,
  commands: readonly Command[] = [],
  systems: readonly System[] = SYSTEMS,
): void {
  const tickOfDay = world.tick % TICKS_PER_DAY;
  for (const system of systems) {
    switch (system.every) {
      case 'tick':
        system.run(world, commands);
        break;
      case 'day':
        if (tickOfDay === 0) system.run(world);
        break;
      case 'day, in slices':
        for (const row of system.rows(world)) {
          if (row.id % TICKS_PER_DAY === tickOfDay) system.run(world, row);
        }
        break;
    }
  }
  world.tick += 1;
}
