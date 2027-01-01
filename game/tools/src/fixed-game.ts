import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { neighbourIds } from '@alive/hex';
import { testMap } from '@alive/mapgen';
import type { Command, Fx, WorkPlan, World } from '@alive/sim';
import {
  buildRoad,
  createSettlement,
  createStore,
  createWorld,
  cutRoad,
  DailyFingerprint,
  fx,
  hashWorld,
  openStore,
  planBuilding,
  putIn,
  rng,
  step,
  TICKS_PER_DAY,
  WITHOUT_AI,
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
 * commands come from the seed too, and the plans of the camps are made by hand, to reach work that the AI
 * does not choose. The AI plays in the recorded games of `tools/replays`. `overnight` may put another world in its place after each day.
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
      changeRoad(world);
    }
    step(world, data, randomCommands(commandLuck), WITHOUT_AI);
    const day = fingerprint.afterStep(world);
    if (day === undefined) continue;
    days.push(day);
    world = overnight(world);
  }
  return { seed, ticks, days, final: hashWorld(world) };
}

/**
 * Each camp has another plan. The first asks for fish, which it has not, and builds. The second hunts
 * in two regions and makes planks by hand, and the last has too few hunters for the winter. It makes
 * tools until its wood is gone. The other tools run out along the way.
 */
const CAMPS: readonly { plan: WorkPlan; tools: Fx }[] = [
  {
    plan: [
      { kind: 'gather', resource: 'berries', share: fx(4) },
      { kind: 'gather', resource: 'wild_grain', share: fx(2) },
      { kind: 'gather', resource: 'fish', share: fx(0.5) },
      { kind: 'build', share: fx(1) },
    ],
    tools: fx(6),
  },
  {
    plan: [
      { kind: 'gather', resource: 'game', share: fx(4) },
      { kind: 'gather', resource: 'wood', share: fx(1) },
      { kind: 'craft', recipe: 'planks', share: fx(1.5) },
    ],
    tools: fx(12),
  },
  {
    plan: [
      { kind: 'gather', resource: 'game', share: fx(4) },
      { kind: 'gather', resource: 'stone', share: fx(1) },
      { kind: 'craft', recipe: 'flint_tools', share: fx(1.5) },
    ],
    tools: fx(0),
  },
];

/** A camp and a scout for each people, until the game makes its own. The first two share maps. */
function settle(world: World): void {
  world.starts.forEach((region, civ) => {
    const store = createStore(civ);
    const { plan = [], tools = fx(0) } = CAMPS[civ] ?? {};
    putIn(store, 'flint_tools', tools);
    world.stores.push(store);
    const extra = ['storehouse', 'knappers_hut'][civ - 1];
    const buildings = ['house', 'house', 'house', ...(extra ? [extra] : [])];
    const camp = createSettlement(civ, civ, region);
    world.settlements.push({
      ...{ ...camp, people: fx(10), store: civ, buildings },
      plan: plan.map((row) => ({ ...row })),
    });
    world.movers.push({ id: civ, civ, kind: 'scout', region });
    const start = world.regions[region];
    if (start) start.owner = civ;
  });
  // The first people has another camp beside its own, where nobody works.
  const [home = 0] = world.starts;
  const second = createSettlement(world.settlements.length, 0, nextTo(world, home));
  world.settlements.push({ ...second, people: fx(7) });
  putIn(openStore(world, second), 'berries', fx(20));
  world.civilisations[1]?.technologies.push('pottery', 'sawmills');
  world.civilisations[2]?.technologies.push('flint_knapping');
  const [first, , last] = world.stores;
  // The first people builds until its wood is gone. Nobody there knows how to make a knapper's hut.
  if (first) putIn(first, 'wood', fx(45));
  for (const building of ['house', 'knappers_hut', 'storehouse', 'house', 'house']) {
    if (world.settlements[0]) planBuilding(world.settlements[0], building);
  }
  if (last) putIn(last, 'wood', fx(15));
  // The hills of the second people have no wood, but the forest beside them has.
  world.settlements[1]?.regions.push(68);
  world.civilisations.forEach(({ id, mapsFrom }) => {
    if (id < 2) mapsFrom.push(1 - id);
  });
}

/** The road between the two camps of the first people is there for ten days, and gone for ten. */
function changeRoad(world: World): void {
  const [home = 0] = world.starts;
  const change = Math.trunc(world.tick / TICKS_PER_DAY / 10) % 2 === 0 ? buildRoad : cutRoad;
  change(world, home, nextTo(world, home));
}

const nextTo = ({ size, regions }: World, home: number): number =>
  neighbourIds(size, home).find((id) => regions[id]?.mix[0]?.terrain !== 'sea') ?? home;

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
