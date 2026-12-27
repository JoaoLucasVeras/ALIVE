import type { GameData } from '@alive/data';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { neighbourIds } from '@alive/hex';
import { testMap } from '@alive/mapgen';
import type { Command, World } from '@alive/sim';
import {
  createSettlement,
  createStore,
  createWorld,
  DailyFingerprint,
  fx,
  hashWorld,
  mul,
  putIn,
  rng,
  step,
  TICKS_PER_DAY,
  yieldOn,
} from '@alive/sim';

export interface FixedGame {
  seed: number;
  ticks: number;
  /** The fingerprint of each day, as `DailyFingerprint` makes it. */
  days: string[];
  /** What `hashWorld` gives at the end. */
  final: string;
}

/**
 * Plays a whole game from a seed, on the test map. Generated maps have their own test, maps.ts. The
 * commands come from the seed too. `overnight` may put another world in its place after each day.
 */
export function playFixedGame(
  seed = 2027,
  ticks = 2000,
  overnight = (world: World): World => world,
): FixedGame {
  const data = loadGameData(gameData);
  let world = createWorld({ seed, civilisations: 3 }, data, testMap());
  settle(world);
  const commandLuck = rng.createStream(seed, 'test commands');
  const fingerprint = new DailyFingerprint(world);
  const days: string[] = [];
  const walkLuck = rng.createStream(seed, 'test scouts');
  for (let i = 0; i < ticks; i++) {
    if (world.tick % TICKS_PER_DAY === 0) {
      wander(world, walkLuck);
      bringFood(world, data);
    }
    step(world, data, randomCommands(commandLuck));
    const day = fingerprint.afterStep(world);
    if (day === undefined) continue;
    days.push(day);
    world = overnight(world);
  }
  return { seed, ticks, days, final: hashWorld(world) };
}

/** Each camp has another diet, and one of them too few gatherers for the winter. */
const DIETS = [
  { foods: ['berries', 'fish', 'wild_grain'], workers: 3 },
  { foods: ['berries', 'game'], workers: 4 },
  { foods: ['berries'], workers: 4 },
];

/** Stands in for work, until people do it. */
function bringFood(world: World, data: GameData): void {
  const day = world.tick / TICKS_PER_DAY;
  world.stores.forEach((store, civ) => {
    const { foods = [], workers = 0 } = DIETS[civ] ?? {};
    for (const food of data.resources.filter(({ id }) => foods.includes(id))) {
      putIn(store, food.id, mul(yieldOn(day, food, data) ?? fx(0), fx(workers)));
    }
  });
}

/** A camp and a scout for each people, until the game makes its own. The first two share maps. */
function settle(world: World): void {
  world.starts.forEach((region, civ) => {
    world.stores.push(createStore(civ));
    const buildings = ['house', 'house', 'house'];
    const camp = createSettlement(civ, civ, region);
    world.settlements.push({ ...camp, people: fx(10), store: civ, buildings });
    world.movers.push({ id: civ, civ, kind: 'scout', region });
    const start = world.regions[region];
    if (start) start.owner = civ;
  });
  world.civilisations.forEach(({ id, mapsFrom }) => {
    if (id < 2) mapsFrom.push(1 - id);
  });
}

/** Each scout takes one step a day in any direction. */
function wander(world: World, luck: rng.RngStream): void {
  for (const mover of world.movers) {
    const near = neighbourIds(world.size, mover.region);
    mover.region = near[rng.int(luck, near.length)] ?? mover.region;
  }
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
