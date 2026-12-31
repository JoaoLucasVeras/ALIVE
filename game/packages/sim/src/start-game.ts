import type { GameData } from '@alive/data';
import { placeFirstCamps } from './first-camps.ts';
import type { World, WorldSettings } from './world.ts';
import { createWorld } from './world.ts';

/** The world of a new game, as every game begins. A replay begins with it too. */
export function startGame(settings: WorldSettings, data: GameData): World {
  const world = createWorld(settings, data);
  placeFirstCamps(world, data);
  return world;
}
