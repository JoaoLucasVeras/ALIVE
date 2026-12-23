import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { testMap } from '@alive/mapgen';
import type { Command } from '@alive/sim';
import { createWorld, fx, hashWorld, rng, step, TICKS_PER_DAY } from '@alive/sim';

export interface FixedGame {
  seed: number;
  ticks: number;
  /** The fingerprint at the end of each day. */
  days: string[];
  final: string;
}

/**
 * Plays a whole game from a seed, on the test map. Generated maps have their own test, maps.ts. The
 * commands come from the seed too.
 */
export function playFixedGame(seed = 2027, ticks = 2000): FixedGame {
  const data = loadGameData(gameData);
  const world = createWorld({ seed, civilisations: 3 }, data, testMap());
  const commandLuck = rng.createStream(seed, 'test commands');
  const days: string[] = [];
  for (let i = 0; i < ticks; i++) {
    step(world, data, randomCommands(commandLuck));
    if (world.tick % TICKS_PER_DAY === 0) days.push(hashWorld(world));
  }
  return { seed, ticks, days, final: hashWorld(world) };
}

/** Up to two commands on about one tick in ten. Slot 4 does not exist, so some are illegal. */
function randomCommands(stream: rng.RngStream): Command[] {
  if (!rng.chance(stream, fx(0.1))) return [];
  return Array.from({ length: 1 + rng.int(stream, 2) }, () => ({
    type: 'Dummy',
    slot: rng.int(stream, 5),
    amount: fx(rng.int(stream, 41) - 20),
  }));
}

/** Describes where two games first differ, or returns undefined when they match. */
export function firstDifference(expected: FixedGame, actual: FixedGame): string | undefined {
  if (expected.seed !== actual.seed || expected.ticks !== actual.ticks) {
    return 'the seed or length of the game changed';
  }
  const day = actual.days.findIndex((hash, index) => hash !== expected.days[index]);
  if (day >= 0) return `first on day ${day + 1} (${expected.days[day]} became ${actual.days[day]})`;
  return expected.final === actual.final ? undefined : 'at the end of the game';
}
