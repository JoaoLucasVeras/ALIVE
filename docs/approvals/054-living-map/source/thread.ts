// The game's own world thread, with the made-up people of growing.ts, and time that can run faster than the game allows.
import gameData from '../../../../game/packages/data/game_data.json';
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import { GameHost } from '../../../../game/apps/client/src/session/game-host.ts';
import { giveWheel, RULES } from './growing.ts';

let fast = 1, began = performance.now(), before = 0;
const now = () => before + (performance.now() - began) * fast;
const host = new GameHost({
  data: loadGameData(gameData), systems: RULES, post: (message) => postMessage(message),
  clock: { now, after(ms, call) { const timer = setTimeout(call, ms / fast); return () => clearTimeout(timer); } },
});
addEventListener('message', ({ data }) => {
  if (data.type === 'wheel') return giveWheel();
  if (data.type !== 'fast') return void host.handle(data);
  before = now(); began = performance.now(); fast = data.fast;
});
