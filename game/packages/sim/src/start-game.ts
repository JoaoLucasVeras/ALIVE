import type { GameData } from '@alive/data';
import { placeFirstCamps } from './first-camps.ts';
import type { World, WorldSettings } from './world.ts';
import { createWorld } from './world.ts';

/**
 * What every people knows when a game begins. Only until research is built: with it, checklist item 60,
 * this is looked at again.
 */
export const KNOWN_AT_START: readonly string[] = ['flint_knapping'];

/** The world of a new game, as every game begins. A replay begins with it too. */
export function startGame(settings: WorldSettings, data: GameData): World {
  const world = createWorld(settings, data);
  placeFirstCamps(world, data);
  for (const people of world.civilisations) people.technologies = [...KNOWN_AT_START].sort();
  return world;
}
