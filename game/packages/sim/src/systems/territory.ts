import type { GameData } from '@alive/data';
import { growClaims } from '../claims.ts';
import type { World } from '../world.ts';

/** Claims grow once a day. Nobody can give an order with a direction yet, so they grow evenly. */
export const updateTerritory = (world: World, data: GameData): void => growClaims(world, data);
