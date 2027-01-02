// The game's own world thread and rules. Only time can run faster than the game allows, the page can make a people a
// tribe, which a game cannot do yet, and it can read how the claims stand.
import gameData from '../../../../game/packages/data/game_data.json';
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import { distance, idToCell } from '../../../../game/packages/hex/src/index.ts';
import { isWater, mainTerrain } from '../../../../game/packages/mapgen/src/index.ts';
import type { World } from '../../../../game/packages/sim/src/index.ts';
import { claimReach, coverLand, isContested, landAtWork, startGame, SYSTEMS, updateSight } from '../../../../game/packages/sim/src/index.ts';
import { GameHost } from '../../../../game/apps/client/src/session/game-host.ts';

const data = loadGameData(gameData), { full } = data.defaults.claims;
let fast = 1, began = performance.now(), before = 0, world: World | undefined, neighbour = false;
const now = () => before + (performance.now() - began) * fast;

/** Moves the second people beside the first, two regions away, where its village will want the same land. */
function moveClose(w: World): void {
  const [mine, other] = w.settlements, here = mine?.regions[0] ?? 0;
  if (!other) return;
  for (const id of other.regions) Object.assign(w.regions[id]!, { owner: null, claims: [] });
  const far = (id: number) => distance(idToCell(w.size, here), idToCell(w.size, id));
  const near = w.regions.filter((r) => far(r.id) === 2 && mainTerrain(r) === 'plains').at(-1);
  if (!near) throw new Error('No plains close by');
  other.regions = [near.id]; coverLand(w, other, near.id, data); updateSight(w, data);
}
function tell(w: World): void {
  const [home] = w.settlements; if (!home) return;
  const work = landAtWork(w, home, data);
  const rows = claimReach(w.size, home, data).filter((id) => !isWater(w.regions[id]!)).map((id) => {
    const land = w.regions[id]!, claim = land.claims.find(({ civ }) => civ === 0);
    return { id, ground: mainTerrain(land), percent: Math.round(((claim?.strength ?? 0) * 100) / full), work: work.has(id), owner: land.owner, both: isContested(land, 0) && land.owner === null };
  });
  postMessage({ type: 'claims', stage: w.civilisations[0]!.stage, tier: home.tier, covered: home.regions.length, owned: w.regions.filter(({ owner }) => owner === 0).length, day: Math.floor(w.tick / 20), rows });
}
const host = new GameHost({
  data, post: (message) => postMessage(message),
  clock: { now, after(ms, call) { const timer = setTimeout(call, ms / fast); return () => clearTimeout(timer); } },
  start(settings, rules) { world = startGame(neighbour ? { ...settings, civilisations: 2 } : settings, rules); if (neighbour) moveClose(world); return world; },
  systems: [...SYSTEMS, { name: 'for the report', every: 'day', run: tell }],
});
addEventListener('message', ({ data: message }) => {
  if (message.type === 'neighbour') { neighbour = message.on; return; }
  if (message.type === 'tribe') { for (const people of world?.civilisations ?? []) people.stage = 'tribe'; if (world) tell(world); return; }
  if (message.type !== 'fast') return void host.handle(message);
  before = now(); began = performance.now(); fast = message.fast;
});
