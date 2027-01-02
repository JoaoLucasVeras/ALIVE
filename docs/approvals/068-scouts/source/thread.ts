// The game's own world thread and rules. Only time can run faster than the game allows, and the page can read where scouts are.
import gameData from '../../../../game/packages/data/game_data.json';
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import type { World } from '../../../../game/packages/sim/src/index.ts';
import { startGame, SYSTEMS, workersOf } from '../../../../game/packages/sim/src/index.ts';
import { GameHost } from '../../../../game/apps/client/src/session/game-host.ts';

const data = loadGameData(gameData);
let fast = 1, began = performance.now(), before = 0;
const now = () => before + (performance.now() - began) * fast;
const trips = new Map<number, { left: number; found: number; cause: string; back?: number }>();

function tell(w: World): void {
  const day = Math.floor(w.tick / 20), [home] = w.settlements, scout = w.movers.find(({ civ }) => civ === 0);
  if (!home) return;
  for (const trip of trips.values()) if (trip.back === undefined && trip.left !== scout?.since) trip.back = day;
  if (scout) trips.set(scout.since, { left: scout.since, found: scout.found.length, cause: scout.cause });
  postMessage({ type: 'scouts', day, out: scout !== undefined, by: scout ? scout.back / 20 : 0, workers: workersOf(home, data), known: w.regions.filter(({ fog }) => fog[0] !== 0).length, level: w.civilisations[0]!.focus.exploration, trips: [...trips.values()].reverse() });
}
const host = new GameHost({
  data, post: (message) => postMessage(message),
  clock: { now, after(ms, call) { const timer = setTimeout(call, ms / fast); return () => clearTimeout(timer); } },
  start: (settings, rules) => startGame(settings, rules),
  systems: [...SYSTEMS, { name: 'for the report', every: 'day', run: tell }],
});
addEventListener('message', ({ data: message }) => {
  if (message.type !== 'fast') return void host.handle(message);
  before = now(); began = performance.now(); fast = message.fast;
});
