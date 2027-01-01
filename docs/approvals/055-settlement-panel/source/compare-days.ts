// The same two lives as mockup/days.ts, told to the game's panel the way the game tells it.
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json';
import { neighbourIds } from '../../../../game/packages/hex/src/index.ts';
import { describeGame } from '../../../../game/apps/client/src/session/describe-game.ts';
import { viewWorld } from '../../../../game/apps/client/src/session/player-view.ts';
import { updateSight } from '../../../../game/packages/sim/src/index.ts';
import type { Life } from '../mockup/states.ts';
import { join, settle } from '../mockup/states.ts';
import { shots } from '../mockup/days.ts';
const data = loadGameData(gameData), SHOTS = shots as Record<string, { day: number }>;
export const days: Record<string, unknown> = {};
function take(life: Life, name: string, at = 0): void {
  const world = structuredClone(life.world), home = world.settlements[0]!; home.name = ''; if (name === 'today') { home.store = null; world.stores = []; home.foodGroups = []; }
  if (name === 'village') { home.tier = 'village'; updateSight(world, data); world.regions[neighbourIds(world.size, home.regions[0]!)[0]!]!.owner = 0; }
  days[name] = { state: describeGame({ ...viewWorld(world, 0, data), speed: 1 }), picked: world.settlements[at]!.id };
}
const { life, second } = settle(); take(life, 'today');
for (let day = 1; day <= 520; day++) { life.next(); if (day === 200) life.found(second[0]!, 'Oakridge'); if (day === 320) join(life, second); for (const [name, at] of [['camp', 0], ['waiting', 1], ['almost', 0], ['village', 0]] as const) if (SHOTS[name]!.day === life.shot().day) take(life, name, at); }
const poor = settle().life; for (let day = 1; day <= 48; day++) { poor.lazy = day > 12; poor.next(); } take(poor, 'hungry');
