import type { GameData } from '@alive/data';
import type { Command } from './commands.ts';
import type { System } from './system.ts';
import { SYSTEMS } from './systems/index.ts';
import { TICKS_PER_DAY } from './ticks.ts';
import type { World } from './world.ts';

export { TICKS_PER_DAY } from './ticks.ts';

/** Moves the world forward by one tick. Changes `world` itself. `data` is the one it was made with. */
export function step(
  world: World,
  data: GameData,
  commands: readonly Command[] = [],
  systems: readonly System[] = SYSTEMS,
): void {
  const tickOfDay = world.tick % TICKS_PER_DAY;
  for (const system of systems) {
    switch (system.every) {
      case 'tick':
        system.run(world, commands, data);
        break;
      case 'day':
        if (tickOfDay === 0) system.run(world, data);
        break;
      case 'day, in slices':
        for (const row of system.rows(world)) {
          if (row.id % TICKS_PER_DAY === tickOfDay) system.run(world, row, data);
        }
        break;
    }
  }
  world.tick += 1;
}
