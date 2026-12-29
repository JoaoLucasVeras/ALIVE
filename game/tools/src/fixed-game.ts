import type { GameData } from '@alive/data';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { neighbourIds } from '@alive/hex';
import { testMap } from '@alive/mapgen';
import type { Command, System, WorkPlan, World } from '@alive/sim';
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
  SYSTEMS,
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
    }
    step(world, data, randomCommands(commandLuck), systems);
    const day = fingerprint.afterStep(world);
    if (day === undefined) continue;
    days.push(day);
    world = overnight(world);
  }
  return { seed, ticks, days, final: hashWorld(world) };
}

/** Each camp has another plan, and the last one too few gatherers for the winter. */
const PLANS: readonly WorkPlan[] = [
  [
    { kind: 'gather', resource: 'berries', share: fx(4) },
    { kind: 'gather', resource: 'fish', share: fx(3) },
    { kind: 'gather', resource: 'wild_grain', share: fx(2) },
    { kind: 'build', share: fx(1) },
    { kind: 'learn', share: fx(1) },
  ],
  [
    { kind: 'gather', resource: 'game', share: fx(3) },
    { kind: 'gather', resource: 'berries', share: fx(3) },
    { kind: 'haul', share: fx(0.5) },
  ],
  [
    { kind: 'gather', resource: 'berries', share: fx(2) },
    { kind: 'craft', building: 'knappers_hut', share: fx(1) },
  ],
];

/** Stands in for gathering, until that step is built: whoever gathers brings home a day's yield. */
function gather(world: World, data: GameData): void {
  const day = Math.trunc(world.tick / TICKS_PER_DAY);
  for (const { jobs, store } of world.settlements) {
    const held = world.stores.find(({ id }) => id === store);
    if (!held) continue;
    for (const job of jobs) {
      if (job.kind !== 'gather') continue;
      const resource = data.resources.find(({ id }) => id === job.resource);
      if (!resource) throw new Error(`No such resource: ${job.resource}`);
      putIn(held, resource.id, mul(yieldOn(day, resource, data) ?? fx(0), fx(job.workers)));
    }
  }
}
const systems: readonly System[] = SYSTEMS.map((system) =>
  system.name === 'gathering' ? { name: 'gathering', every: 'day', run: gather } : system,
);

/** A camp and a scout for each people, until the game makes its own. The first two share maps. */
function settle(world: World): void {
  world.starts.forEach((region, civ) => {
    world.stores.push(createStore(civ));
    const buildings = ['house', 'house', 'house'];
    const plan = PLANS[civ]?.map((row) => ({ ...row })) ?? [];
    const camp = createSettlement(civ, civ, region);
    world.settlements.push({ ...camp, people: fx(10), store: civ, buildings, plan });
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
