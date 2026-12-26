import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };

/** The design data for the screen: names, eras and prices. The world's thread loads its own. */
export const DESIGN = loadGameData(gameData);
