import type { GameData } from '@alive/data';
import type { World, WorldSettings } from '@alive/sim';
import { startGame, step, TICKS_PER_DAY } from '@alive/sim';
import type { PeopleRecord } from './watch-people.ts';
import { PeopleWatcher } from './watch-people.ts';

/** One whole game as the harness saw it, as plain data. */
export interface GameRecord {
  seed: number;
  /** Days it was played. Fewer than asked when a fault in the rules stopped it. */
  days: number;
  peoples: PeopleRecord[];
  /** The fault that stopped the game, or null. */
  fault: string | null;
}

/** Plays one game without a screen. Nobody gives commands, so the AI leads every people. */
export function playGame(
  settings: WorldSettings,
  days: number,
  data: GameData,
  play: (world: World, data: GameData) => void = step,
): GameRecord {
  const { seed } = settings;
  const watchers: PeopleWatcher[] = [];
  let day = 0;
  let fault: string | null = null;
  try {
    const world = startGame(settings, data);
    watchers.push(...world.civilisations.map(({ id }) => new PeopleWatcher(id, data)));
    for (; day < days; day++) {
      for (let tick = 0; tick < TICKS_PER_DAY; tick++) play(world, data);
      for (const watcher of watchers) watcher.afterDay(world, day + 1);
    }
  } catch (error) {
    fault = error instanceof Error ? error.message : String(error);
  }
  return { seed, days: day, peoples: watchers.map((watcher) => watcher.record(day)), fault };
}
