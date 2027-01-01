// The game's own world thread and rules. Only time can run faster than the game allows, and the page can read the reasons.
import gameData from '../../../../game/packages/data/game_data.json';
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import { GameHost } from '../../../../game/apps/client/src/session/game-host.ts';

let fast = 1, began = performance.now(), before = 0;
const now = () => before + (performance.now() - began) * fast;
const host = new GameHost({
  data: loadGameData(gameData), post: (message) => postMessage(message),
  clock: { now, after(ms, call) { const timer = setTimeout(call, ms / fast); return () => clearTimeout(timer); } },
});
addEventListener('message', ({ data }) => {
  if (data.type !== 'fast') return void host.handle(data);
  before = now(); began = performance.now(); fast = data.fast;
});
