/**
 * The thread that runs the world, beside the one that draws the screen. A heavy moment here never
 * holds up a button there. Everything it does is in `GameHost`.
 */
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { GameHost } from './game-host.ts';
import type { ToWorker } from './messages.ts';
import type { Clock } from './pace.ts';

const clock: Clock = {
  now: () => performance.now(),
  after(ms, call) {
    const timer = setTimeout(call, ms);
    return () => clearTimeout(timer);
  },
};

const host = new GameHost({
  data: loadGameData(gameData),
  clock,
  post: (message) => postMessage(message),
});
addEventListener('message', ({ data }: MessageEvent<ToWorker>) => void host.handle(data));
