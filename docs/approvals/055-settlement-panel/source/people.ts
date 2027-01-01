// The made-up people of report 055. Food, work, crafting, building, stores, roads, births, winter and what each people sees are the
// game's own rules. Made up here: who works where and what is built (the plan of mockup/states.ts, until the AI of item 55), the
// second camp and its road (item 63), what they know (item 60), and becoming a village (item 61).
import type { GameData } from '../../../../game/packages/data/src/index.ts';
import { neighbourIds } from '../../../../game/packages/hex/src/index.ts';
import { isWater } from '../../../../game/packages/mapgen/src/index.ts';
import type { System, World, WorldSettings } from '../../../../game/packages/sim/src/index.ts';
import { dayOf, startGame, step, SYSTEMS, TICKS_PER_DAY, updateSight } from '../../../../game/packages/sim/src/index.ts';
import type { Life } from '../mockup/states.ts';
import { join, settle } from '../mockup/states.ts';

/** The page asks for one of these beginnings by the number of the world. Any other number is the game as it is, without the made-up part. */
export const BEGINNINGS: Record<number, { days: number; lazy?: boolean }> = { 1: { days: 8 }, 2: { days: 380 }, 3: { days: 500 }, 4: { days: 46, lazy: true } };
let life: Life | undefined, way: number[] = [], lazy = false;

export const madeUp: System = { name: 'made-up people', every: 'day', run(world: World, data: GameData) {
  if (!life) return; const day = dayOf(world);
  life.lazy = lazy && day >= 12;
  if (day === 200) { life.found(way[0]!, 'Oakridge'); world.regions[way[0]!]!.owner = 0; updateSight(world, data); } if (day === 320) join(life, way);
  for (const home of world.settlements) {
    life.plan(home); if (home.tier !== 'camp' || home.people < 60_000) continue; home.tier = 'village';
    for (const id of neighbourIds(world.size, home.regions[0]!)) { const land = world.regions[id]!; if (land.owner === null && !isWater(land)) land.owner = 0; }
  }
} };
export const RULES: readonly System[] = [madeUp, ...SYSTEMS];
export function begin(settings: WorldSettings, data: GameData): World {
  const wanted = BEGINNINGS[settings.seed]; life = undefined; if (!wanted) return startGame({ ...settings, size: 'small' }, data);
  const made = settle(); life = made.life; way = made.second; lazy = wanted.lazy ?? false; const { world } = life, home = world.settlements[0]!.regions[0]!;
  world.starts[0] = home; world.regions[home]!.owner = 0; updateSight(world, data);
  for (let tick = 0; tick < wanted.days * TICKS_PER_DAY; tick++) step(world, data, [], RULES);
  return world;
}
