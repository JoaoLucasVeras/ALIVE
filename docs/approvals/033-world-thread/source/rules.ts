// What the page adds to the game, for both ways of running it: a camp and four walking scouts for each people.
// Everything it does is decided by the world alone, so the same world always goes the same way.
import { neighbourIds } from '../../../../game/packages/hex/src/index.ts';
import { isWater } from '../../../../game/packages/mapgen/src/index.ts';
import type { GameData } from '../../../../game/packages/data/src/index.ts';
import type { System, World } from '../../../../game/packages/sim/src/index.ts';
import { createSettlement, FOG, lookAround, rng, SYSTEMS, updateSight } from '../../../../game/packages/sim/src/index.ts';
import type { Clock } from '../../../../game/apps/client/src/session/pace.ts';

export const clock: Clock = { now: () => performance.now(), after: (ms, call) => { const timer = setTimeout(call, ms); return () => clearTimeout(timer); } };

/** One step on the shortest way to land that borders on something its people never saw. */
function towardUnknown(world: World, civ: number, from: number, luck: rng.RngStream): number {
  const first = new Map([[from, from]]), list = [from];
  for (const id of list) {
    const around = neighbourIds(world.size, id);
    if (id !== from && around.some((next) => world.regions[next]!.fog[civ] === FOG.unknown)) return first.get(id)!;
    for (const next of rng.shuffle(luck, around)) if (!first.has(next) && !isWater(world.regions[next]!)) { first.set(next, id === from ? next : first.get(id)!); list.push(next); }
  }
  return from;
}

/** How long the pretend heavy rules take in each tick. At fast speed a tick has 50 ms in all. */
const HEAVY = 45;

export function pageRules(data: GameData, heavy = false): { systems: System[]; prepare: (world: World) => void } {
  const scouts: System = {
    name: 'scouts of the page', every: 'day',
    run(world) {
      const luck = rng.createStream(world.seed, `scouts ${world.tick}`);
      for (const scout of world.movers) { scout.region = towardUnknown(world, scout.civ, scout.region, luck); lookAround(world, scout.civ, scout.region, data.defaults.sight.scout); }
    },
  };
  const slow: System = { name: 'pretend heavy rules', every: 'tick', run() { for (const end = performance.now() + HEAVY; performance.now() < end; ); } };
  return {
    systems: heavy ? [...SYSTEMS, scouts, slow] : [...SYSTEMS, scouts],
    prepare(world) {
      world.starts.forEach((region, civ) => {
        world.settlements.push(createSettlement(civ, civ, region)); world.regions[region]!.owner = civ;
        for (let i = 0; i < 4; i++) world.movers.push({ id: world.movers.length, civ, kind: 'scout', region });
      });
      updateSight(world, data);
    },
  };
}
