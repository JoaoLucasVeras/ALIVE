import type { GameData, Terrain } from '@alive/data';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { cellToId, distance, idToCell, neighbourIds } from '@alive/hex';
import type { GameMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { coverLand } from './spreading.ts';
import type { FocusLevel } from './guidance.ts';
import { fx } from './fx.ts';
import { hashWorld } from './hash-world.ts';
import { workersOf } from './population.ts';
import { FOG } from './region.ts';
import { deserialize, serialize } from './save/index.ts';
import { sendScout } from './scouts.ts';
import type { Settlement } from './settlement.ts';
import { createSettlement } from './settlement.ts';
import { updateSight } from './sight.ts';
import { startGame } from './start-game.ts';
import { step, TICKS_PER_DAY } from './step.ts';
import type { System } from './system.ts';
import { moveMovers } from './systems/movers.ts';
import type { World } from './world.ts';
import { createWorld } from './world.ts';

const data = loadGameData(gameData);
const { tripDays, firstDay, everyDays, daysPerRegion, daysPerMountain } = data.defaults.scouts;
const SIZE = { cols: 25, rows: 25 };
const at = (col: number, row: number): number => cellToId(SIZE, { col, row });
const HERE = at(12, 12);
const WALK_ONLY: readonly System[] = [
  { name: 'movers', every: 'tick', run: moveMovers },
  { name: 'sight', every: 'day', run: updateSight },
];

/** A camp of ten in the middle of a land, all plains but for what is given by region. */
function land(ground: (id: number) => Terrain = () => 'plains') {
  const map: GameMap = {
    size: SIZE,
    regions: Array.from({ length: SIZE.cols * SIZE.rows }, (_, id) => ({
      ...{ id, ...idToCell(SIZE, id), mix: [{ terrain: ground(id), share: fx(1) }] },
      ...{ temperature: 'mild', rainfall: 'medium', rivers: [], coast: false, site: null },
      resources: [],
    })),
    ...{ overseas: [], starts: [], independents: [], unfair: false },
  };
  const world = createWorld({ seed: 1, civilisations: 1 }, data, map);
  const home: Settlement = { ...createSettlement(0, 0, HERE), people: fx(10) };
  world.settlements.push(home);
  coverLand(world, home, HERE, data);
  updateSight(world, data);
  return { world, home };
}
const away = (id: number): number => distance(idToCell(SIZE, HERE), idToCell(SIZE, id));
const known = (world: World): number[] =>
  world.regions.filter(({ fog }) => fog[0] !== FOG.unknown).map(({ id }) => id);

/** Walks until the scout is home. Gives every region they came through, and the days it took. */
function walk(world: World, rules: GameData = data): { way: number[]; days: number } {
  const way = [world.movers[0]?.region ?? -1];
  const from = world.tick;
  while (world.movers.length > 0 && world.tick < from + 100 * TICKS_PER_DAY) {
    step(world, rules, [], WALK_ONLY);
    const now = world.movers[0]?.region;
    if (now !== undefined && now !== way.at(-1)) way.push(now);
  }
  // The world is one tick further than the one on which they came home.
  return { way, days: (world.tick - 1 - from) / TICKS_PER_DAY };
}

describe('a scout on the way', () => {
  it('sees new land, step by step, and is home in time', () => {
    const { world, home } = land();
    const before = known(world);
    expect(sendScout(world, home, data)).toBe(true);
    const { way, days } = walk(world);
    expect(days).toBeLessThanOrEqual(tripDays);
    expect(days).toBeGreaterThan(tripDays / 2);
    for (const [i, id] of way.entries()) {
      if (i > 0) expect(neighbourIds(SIZE, way[i - 1] ?? -1)).toContain(id);
    }
    // Everything within two regions of their way, and nothing else.
    const { scout: sight } = data.defaults.sight;
    const near = world.regions.filter((region) =>
      way.some((id) => distance(idToCell(SIZE, id), region) <= sight),
    );
    const all = new Set([...before, ...near.map(({ id }) => id)]);
    expect(known(world)).toEqual([...all].sort((a, b) => a - b));
    expect(all.size).toBeGreaterThan(before.length + 30);
  });

  it('remembers exactly the land that was new', () => {
    const { world, home } = land();
    const before = new Set(known(world));
    sendScout(world, home, data);
    const [scout] = world.movers;
    if (!scout) throw new Error('nobody left');
    let found: number[] = [];
    while (world.movers.length > 0) {
      step(world, data, [], WALK_ONLY);
      const [mover] = world.movers;
      if (mover?.kind === 'scout') found = mover.found;
    }
    expect(found).toEqual(known(world).filter((id) => !before.has(id)));
  });

  it('takes one worker from home until they are back', () => {
    const { world, home } = land();
    const all = workersOf(home, data);
    sendScout(world, home, data);
    expect(workersOf(home, data)).toBe(all - 1);
    expect(home.people).toBe(fx(10));
    walk(world);
    expect([home.away, workersOf(home, data)]).toEqual([0, all]);
  });

  it('walks around water', () => {
    const wet = (id: number): boolean => idToCell(SIZE, id).col >= 14;
    const { world, home } = land((id) => (wet(id) ? 'lake' : 'plains'));
    for (let trip = 0; trip < 4; trip++) {
      sendScout(world, home, data);
      expect(walk(world).way.some(wet)).toBe(false);
    }
  });

  it('needs longer for mountains', () => {
    const { world, home } = land((id) => (id === HERE ? 'plains' : 'mountain'));
    sendScout(world, home, data);
    const [scout] = world.movers;
    expect((scout?.arrives ?? 0) - world.tick).toBe(daysPerMountain * TICKS_PER_DAY);
    expect(walk(world).days).toBeLessThanOrEqual(tripDays);
    const plains = land();
    sendScout(plains.world, plains.home, data);
    expect(plains.world.movers[0]?.arrives).toBe(daysPerRegion * TICKS_PER_DAY);
  });

  it('looks first on the side where the player wants to go', () => {
    for (const toward of [at(24, 12), at(0, 12), at(12, 0)]) {
      const { world, home } = land();
      sendScout(world, home, data, 'need', toward);
      const goal = idToCell(SIZE, toward);
      const first = idToCell(SIZE, world.movers[0]?.to ?? HERE);
      expect(distance(first, goal)).toBeLessThanOrEqual(distance(idToCell(SIZE, HERE), goal));
    }
  });

  it('is gone with a home where nobody is left', () => {
    const { world, home } = land();
    sendScout(world, home, data);
    home.people = fx(0);
    walk(world);
    expect([world.movers, home.away]).toEqual([[], 0]);
  });

  it('goes on the same after a save in the middle of the way', () => {
    const { world, home } = land();
    sendScout(world, home, data);
    for (let i = 0; i < 7 * TICKS_PER_DAY + 3; i++) step(world, data, [], WALK_ONLY);
    const again = deserialize(serialize(world));
    walk(world);
    walk(again);
    expect(hashWorld(again)).toBe(hashWorld(world));
  });
});

describe('when nothing new is in reach', () => {
  it('nobody leaves an island that is known', () => {
    const { world, home } = land((id) => (away(id) <= 1 ? 'plains' : 'lake'));
    expect(sendScout(world, home, data)).toBe(true);
    walk(world);
    while (sendScout(world, home, data)) walk(world);
    expect(home.away).toBe(0);
    // From its beaches two regions of water can be seen.
    expect(known(world).every((id) => away(id) <= 3)).toBe(true);
    expect(known(world)).toHaveLength(37);
  });

  it('a trip always ends, and the known land grows until the days do not reach further', () => {
    const { world, home } = land();
    let [trips, size] = [0, 0];
    while (sendScout(world, home, data) && trips < 60) {
      size = known(world).length;
      expect(walk(world).days).toBeLessThanOrEqual(tripDays);
      expect(known(world).length).toBeGreaterThan(size);
      trips += 1;
    }
    expect(trips).toBeLessThan(60);
    const reach = tripDays / 2 / daysPerRegion + data.defaults.sight.scout;
    expect(Math.max(...known(world).map(away))).toBeLessThanOrEqual(reach);
  });
});

/** The days on which a scout set off, and how many were ever out at once. */
function departures(level: FocusLevel, days: number, change?: (world: World, day: number) => void) {
  const openings = [{ focus: { exploration: level } }];
  const world = startGame({ seed: 3, civilisations: 1, size: 'small', openings }, data);
  const left: number[] = [];
  const causes: string[] = [];
  for (let day = 0; day < days; day++) {
    change?.(world, day);
    for (let i = 0; i < TICKS_PER_DAY; i++) step(world, data);
    expect(world.movers.length).toBeLessThanOrEqual(1);
    expect(world.settlements[0]?.away).toBe(world.movers.length);
    const [scout] = world.movers;
    if (!scout || scout.since === left.at(-1)) continue;
    left.push(scout.since);
    causes.push(scout.cause);
  }
  return { world, left, causes };
}

describe('the Exploration priority', () => {
  it('sends a scout now and then on Normal', () => {
    const { left, causes } = departures('normal', 150);
    expect(left).toEqual([firstDay, firstDay + everyDays.normal, firstDay + 2 * everyDays.normal]);
    expect(causes).toEqual(['need', 'need', 'need']);
  });

  it('sends them more often on High, and says that this is why', () => {
    const { left, causes } = departures('high', 150);
    expect(left.length).toBeGreaterThan(3);
    left.slice(1).forEach((day, i) => {
      expect(day - (left[i] ?? 0)).toBeGreaterThanOrEqual(everyDays.high);
    });
    expect(causes.slice(0, 2)).toEqual(['need', 'priority']);
  });

  it('sends nobody on Low, and lets a scout who is out come home', () => {
    expect(departures('low', 100).left).toEqual([]);
    const { world, left } = departures('normal', 150, ({ civilisations: [people] }, day) => {
      if (people && day === firstDay + 5) people.focus.exploration = 'low';
    });
    expect(left).toEqual([firstDay]);
    expect(world.movers).toEqual([]);
  });

  it('waits while people are in danger or too few', () => {
    const late = firstDay + 12;
    const hungry = departures('high', late + 8, ({ settlements: [home] }, day) => {
      const [reason] = home?.reasons ?? [];
      if (home && reason && day < late) home.reasons = [{ ...reason, cause: 'danger' }];
    });
    expect(hungry.left).toEqual([late]);
    const few = departures('high', firstDay + 10, ({ settlements: [home] }) => {
      if (home) home.people = fx(9);
    });
    expect(few.left).toEqual([]);
  });
});

it('every people explores for itself, in the same way each time', () => {
  const play = (): World => {
    const world = startGame({ seed: 9, civilisations: 3, size: 'small' }, data);
    for (let i = 0; i < 60 * TICKS_PER_DAY; i++) step(world, data);
    return world;
  };
  const world = play();
  for (const { id } of world.civilisations) {
    expect(world.regions.filter(({ fog }) => fog[id] !== FOG.unknown).length).toBeGreaterThan(40);
  }
  expect(hashWorld(play())).toBe(hashWorld(world));
});
