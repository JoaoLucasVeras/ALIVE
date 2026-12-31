// The game of report 050. The world, the recording and the replay are the game's own code. Only the two rules
// here are this page's, so that a command shows on the map: those are later steps of the game.
import type { GameData } from '../../../../game/packages/data/src/index.ts';
import { neighbourIds } from '../../../../game/packages/hex/src/index.ts';
import { isWater } from '../../../../game/packages/mapgen/src/index.ts';
import type { System, World, WorldSettings } from '../../../../game/packages/sim/src/index.ts';
import { FOG, lookAround, rng, startGame, SYSTEMS, updateSight } from '../../../../game/packages/sim/src/index.ts';

const SCOUTS = 3, cell = (world: World, id: number) => world.regions[id]!;

/** A usual new game, with three scouts beside the camp. */
export function start(settings: WorldSettings, data: GameData): World {
  const world = startGame(settings, data);
  for (let id = 0; id < SCOUTS; id++) world.movers.push({ id, civ: 0, kind: 'scout', region: world.starts[0]! });
  updateSight(world, data); return world;
}
/** One step on the shortest way to land that borders on something its people never saw. */
function towardUnknown(world: World, from: number, luck: rng.RngStream): number {
  const first = new Map([[from, from]]), list = [from];
  for (const id of list) {
    const around = neighbourIds(world.size, id);
    if (id !== from && around.some((next) => cell(world, next).fog[0] === FOG.unknown)) return first.get(id)!;
    for (const next of rng.shuffle(luck, around)) if (!first.has(next) && !isWater(cell(world, next))) { first.set(next, id === from ? next : first.get(id)!); list.push(next); }
  }
  return from;
}
/** Exploration sets how far scouts walk in a day, and Expansion how often the people takes a region. */
export const rules = (steps = { low: 0, normal: 1, high: 3 }, wait = { low: 0, normal: 4, high: 1 }): readonly System[] => [...SYSTEMS,
  { name: 'scouts', every: 'day', run(world, data) {
    const luck = rng.createStream(world.seed, `scouts ${world.tick}`), many = steps[world.civilisations[0]!.focus.exploration];
    for (let i = 0; i < many; i++) for (const scout of world.movers) { scout.region = towardUnknown(world, scout.region, luck); lookAround(world, 0, scout.region, data.defaults.sight.scout); }
  } },
  { name: 'land', every: 'day', run(world) {
    const days = wait[world.civilisations[0]!.focus.expansion]; if (!days || (world.tick / 20) % days) return;
    const own = world.regions.filter(({ owner }) => owner === 0).map(({ id }) => id), free = [...new Set(own.flatMap((id) => neighbourIds(world.size, id)))].filter((id) => cell(world, id).owner === null && !isWater(cell(world, id))).sort((a, b) => a - b);
    if (free.length) cell(world, free[rng.int(rng.createStream(world.seed, `land ${world.tick}`), free.length)]!).owner = 0;
  } },
];
export const RULES = rules();
/** The same, but scouts walk one region further, as a mistake in the code would do it. */
export const ONE_RULE_CHANGED = rules({ low: 0, normal: 2, high: 4 });
