// The page's thread: the game's own host, as in game/apps/client/src/session/worker.ts, with the page's camps and scouts.
import gameData from '../../../../game/packages/data/game_data.json' with { type: 'json' };
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import { GameHost } from '../../../../game/apps/client/src/session/game-host.ts';
import { clock, pageRules } from './rules.ts';

declare const name: string;
const data = loadGameData(gameData);
const host = new GameHost({ data, clock, post: (message) => postMessage(message), ...pageRules(data, name === 'heavy') });
addEventListener('message', (event) => void host.handle(event.data));
