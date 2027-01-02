// The game's own world thread and rules. Time can run faster than the game allows, and the page can ask for a famine.
// The famine is made up: a tenth of the people are gone each day, until one region has room for all.
import gameData from '../../../../game/packages/data/game_data.json';
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import { SYSTEMS } from '../../../../game/packages/sim/src/index.ts';
import { GameHost } from '../../../../game/apps/client/src/session/game-host.ts';

let fast = 1, began = performance.now(), before = 0;
const now = () => before + (performance.now() - began) * fast;
let famine = false;
const strike: (typeof SYSTEMS)[number] = { name: 'a famine for this page', every: 'day', run(world) { const [home] = world.settlements; if (!famine || !home) return; home.people = Math.floor(home.people * 0.9) as typeof home.people; famine = home.people > 88_000; } };
const host = new GameHost({
  systems: SYSTEMS.flatMap((system) => (system.name === 'population' ? [system, strike] : [system])),
  data: loadGameData(gameData), post: (message) => postMessage(message),
  clock: { now, after(ms, call) { const timer = setTimeout(call, ms / fast); return () => clearTimeout(timer); } },
});
addEventListener('message', ({ data }) => {
  if (data.type === 'famine') return void (famine = true);
  if (data.type !== 'fast') return void host.handle(data);
  before = now(); began = performance.now(); fast = data.fast;
});
