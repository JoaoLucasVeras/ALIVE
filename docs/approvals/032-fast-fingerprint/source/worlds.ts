// The worlds of the report: a new one from the map generator, and the full late game of the speed test.
import type { GameData } from '../../../../game/packages/data/src/index.ts';
import type { MapSize } from '../../../../game/packages/mapgen/src/index.ts';
import type { World } from '../../../../game/packages/sim/src/index.ts';
import { canonical } from '../../../../game/packages/sim/src/canonical.ts';
import { fnv1a64 } from '../../../../game/packages/data/src/hash.ts';
import {
  createSettlement,
  createWorld,
  DailyFingerprint,
  step,
} from '../../../../game/packages/sim/src/index.ts';
import { compile } from '../../../../game/tools/src/speed/catalogue.ts';
import { standIns } from '../../../../game/tools/src/speed/rules/index.ts';
import { asWorld, makeTestGame } from '../../../../game/tools/src/speed/test-world.ts';

export const SIZES: Record<string, { land: number; peoples: number }> = {
  small: { land: 800, peoples: 3 },
  medium: { land: 1800, peoples: 5 },
  large: { land: 3250, peoples: 7 },
  huge: { land: 8000, peoples: 16 },
};
export type Kind = 'new' | 'late';
export interface Playing {
  world: World;
  tick: () => void;
}

export function start(size: string, kind: Kind, data: GameData): Playing {
  const { land, peoples } = SIZES[size]!;
  if (kind === 'late') {
    const catalogue = compile(data);
    const game = makeTestGame(land, peoples, data, catalogue);
    const [world, systems] = [asWorld(game.world), standIns(game, catalogue)];
    return { world, tick: () => step(world, data, [], systems) };
  }
  const world = createWorld({ seed: 32, civilisations: peoples, size: size as MapSize }, data);
  world.starts.forEach((region, civ) => {
    world.settlements.push(createSettlement(civ, civ, region));
    world.movers.push({ id: civ, civ, kind: 'scout', region });
    world.regions[region]!.owner = civ;
  });
  return { world, tick: () => step(world, data) };
}

/** The fingerprint as it was before this step: the whole world as text, then a code of the text. */
export const oldWay = (world: World): string => fnv1a64(canonical(world));

export interface Times {
  /** Milliseconds of the old way, once for each day. */
  old: number[];
  /** Milliseconds of the new way, on every tick. */
  now: number[];
  /** Milliseconds of the simulation itself, on every tick. */
  sim: number[];
  codes: string[];
}

/** Plays some days and times both ways. */
export function play({ world, tick }: Playing, days: number, clock: () => number): Times {
  const daily = new DailyFingerprint(world);
  const times: Times = { old: [], now: [], sim: [], codes: [] };
  const timed = <T>(list: number[], run: () => T): T => {
    const from = clock();
    const result = run();
    list.push(clock() - from);
    return result;
  };
  for (let i = 0; i < days * 20; i++) {
    timed(times.sim, tick);
    const code = timed(times.now, () => daily.afterStep(world));
    if (code === undefined) continue;
    times.codes.push(code);
  }
  // Afterwards, because the text it throws away would slow down the ticks that follow it.
  for (let day = 0; day < days; day++) timed(times.old, () => oldWay(world));
  return times;
}
