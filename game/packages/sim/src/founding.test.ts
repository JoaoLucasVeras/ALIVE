import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { distance, idToCell } from '@alive/hex';
import { describe, expect, it } from 'vitest';
import type { FocusLevel } from './guidance.ts';
import { fx, sub, toNumber } from './fx.ts';
import { hashWorld } from './hash-world.ts';
import { FOG } from './region.ts';
import { layRoads } from './road-plan.ts';
import { buildRoad, roadNetworks } from './roads.ts';
import { deserialize, serialize } from './save/index.ts';
import { createSettlement } from './settlement.ts';
import { startGame } from './start-game.ts';
import { step, TICKS_PER_DAY } from './step.ts';
import { withoutDisasters } from './test-people.ts';
import type { World } from './world.ts';

const data = withoutDisasters(loadGameData(gameData));
const { people: GROUP, peopleAtHome, everyDays, regionsApart } = data.defaults.settlers;
const { workPerRegion, stonePerRegion } = data.defaults.roads;

/** A people of `many` in a village with enough of everything, in a real small world. */
function village(expansion: FocusLevel, many = 65, seed = 3): World {
  const openings = [{ focus: { expansion } }];
  const world = startGame({ seed, civilisations: 1, size: 'small', openings }, data);
  live(world, 2);
  const [home] = world.settlements;
  const [store] = world.stores;
  if (!home || !store) throw new Error('no home');
  // They know the land, as if scouts had seen all of it.
  for (const { fog } of world.regions) fog[0] ||= FOG.seen;
  home.tier = 'village';
  home.people = fx(many);
  home.buildings = [...Array.from({ length: 16 }, () => 'house'), 'knappers_hut', 'storehouse'];
  const more = { berries: 150, game: 150, wood: 60, stone: 60, flint_tools: 40 };
  store.goods = Object.entries(more).map(([good, amount]) => ({ good, amount: fx(amount) }));
  store.goods.sort((a, b) => (a.good < b.good ? -1 : 1));
  return world;
}
function live(world: World, days: number, each?: (day: number) => void): void {
  for (let day = 0; day < days; day++) {
    for (let i = 0; i < TICKS_PER_DAY; i++) step(world, data);
    each?.(day);
  }
}
const settlersOf = (world: World) => world.movers.filter(({ kind }) => kind === 'settlers');

describe('who founds a new place', () => {
  it('goes by itself on High, once enough people stay at home', () => {
    const world = village('high');
    live(world, 2);
    expect(settlersOf(world)).toMatchObject([{ cause: 'priority', people: fx(GROUP) }]);
    const few = village('high', GROUP + peopleAtHome - 8);
    live(few, 2);
    expect(settlersOf(few)).toEqual([]);
  });

  it.each(['low', 'normal'] as const)('stays while there is room, on %s', (level) => {
    const world = village(level);
    live(world, 2);
    expect(settlersOf(world)).toEqual([]);
    expect(world.civilisations[0]?.settling.waits).toBe('priority');
    expect(world.civilisations[0]?.settling.region).not.toBeNull();
  });

  it.each(['low', 'normal', 'high'] as const)('goes when the village is full, on %s', (level) => {
    const world = village(level, 250);
    const [home] = world.settlements;
    if (!home) throw new Error('no home');
    // It has as much land as a village can.
    const beside = world.regions.find(
      (region) =>
        region.owner === null &&
        distance(region, idToCell(world.size, home.regions[0] ?? 0)) === 1 &&
        region.mix[0]?.terrain === 'plains',
    );
    if (beside) {
      home.regions.push(beside.id);
      beside.owner = 0;
    }
    for (const row of world.stores[0]?.goods ?? []) row.amount = fx(toNumber(row.amount) * 10);
    live(world, 2);
    expect(settlersOf(world)).toMatchObject([{ cause: 'full' }]);
  });

  it('waits until there is food enough for those who stay', () => {
    const world = village('high');
    const [store] = world.stores;
    if (store) store.goods = store.goods.map((row) => ({ ...row, amount: fx(20) }));
    live(world, 1);
    expect(settlersOf(world)).toEqual([]);
    expect(['food', 'danger']).toContain(world.civilisations[0]?.settling.waits);
  });

  it('never stays alone past what the stage holds, but on High', () => {
    for (const level of ['normal', 'high'] as const) {
      const world = village(level, 250);
      const [home] = world.settlements;
      if (!home) throw new Error('no home');
      for (const row of world.stores[0]?.goods ?? []) row.amount = fx(toNumber(row.amount) * 10);
      // A band that has two places already.
      const other = world.regions.find(
        (region) =>
          region.mix[0]?.terrain === 'plains' &&
          distance(region, idToCell(world.size, home.regions[0] ?? 0)) === regionsApart,
      );
      if (!other) throw new Error('no land');
      world.settlements.push({
        ...createSettlement(1, 0, other.id),
        ...{ people: fx(10), buildings: ['house'] },
      });
      live(world, 3);
      expect(settlersOf(world)).toHaveLength(level === 'high' ? 1 : 0);
    }
  });
});

describe('a people on High for two years', () => {
  const world = village('high');
  const left: number[] = [];
  const joined = new Map<number, number>();
  const founded = new Map<number, number>();
  const begun = new Map<number, number>();
  let hungry = 0;
  const halfway: { world?: World } = {};
  live(world, 2 * data.defaults.time.daysPerYear, (day) => {
    const [settlers] = settlersOf(world);
    if (settlers && settlers.since !== left.at(-1)) left.push(settlers.since);
    for (const home of world.settlements) {
      if (!founded.has(home.id)) founded.set(home.id, day);
      if (home.road && !begun.has(home.road.to)) begun.set(home.road.to, day);
      if (home.road && !halfway.world && home.road.laid > 0) {
        halfway.world = deserialize(serialize(world));
      }
      if (home.store === world.settlements[0]?.store && !joined.has(home.id)) {
        joined.set(home.id, day);
      }
      if (home.hungryDays > 0) hungry += 1;
    }
  });

  it('sends one group a year, and nobody goes hungry', () => {
    expect(left).toHaveLength(2);
    expect((left[1] ?? 0) - (left[0] ?? 0)).toBeGreaterThanOrEqual(everyDays);
    expect(hungry).toBe(0);
    for (const { people } of world.settlements) expect(people).toBeGreaterThanOrEqual(fx(GROUP));
  });

  it('lays a road to the new place, and then the two share a store', () => {
    const [, camp] = world.settlements;
    expect(camp && founded.get(camp.id)).toBeGreaterThan(0);
    expect(begun.get(1)).toBeGreaterThanOrEqual(founded.get(1) ?? Infinity);
    const days = (joined.get(1) ?? Infinity) - (begun.get(1) ?? 0);
    expect(days).toBeGreaterThan(14);
    expect(days).toBeLessThan(40);
    const network = roadNetworks(world);
    expect(network(camp?.regions[0] ?? -1)).toBe(network(world.settlements[0]?.regions[0] ?? -2));
    expect(world.roads.length).toBeGreaterThanOrEqual(regionsApart);
  });

  it('goes on the same after a save while a road is half done', () => {
    const { world: again } = halfway;
    if (!again) throw new Error('no road');
    while (again.tick < world.tick) step(again, data);
    expect(hashWorld(again)).toBe(hashWorld(world));
  });

  it('comes to the same on every computer', () => {
    // Change this on purpose only.
    expect(hashWorld(world)).toBe('b725be55a8cfe4ba');
  });
});

describe('work on a road', () => {
  const laying = () => {
    const world = village('high');
    for (let i = 0; i < 40 && !world.settlements.some(({ road }) => road); i++) live(world, 1);
    const home = world.settlements.find(({ road }) => road);
    if (!home?.road) throw new Error('no road');
    return { world, home, road: home.road };
  };

  /** A day of five people at work, and nothing else. */
  const work = (world: World, home: World['settlements'][number], stone: number): void => {
    home.jobs = [{ kind: 'road', workers: 5 }];
    const [store] = world.stores;
    if (store) store.goods = [{ good: 'stone', amount: fx(stone) }];
    layRoads(world, data);
  };

  it('takes the stone of a region when its work begins, and then needs no more of it', () => {
    const { world, home, road } = laying();
    Object.assign(road, { laid: 0, work: fx(0) });
    world.roads = [];
    work(world, home, 1);
    expect(road.work).toBe(0);
    work(world, home, 3);
    const aDay = road.work;
    expect(aDay).toBeGreaterThan(0);
    expect(world.stores[0]?.goods).toEqual([{ good: 'stone', amount: sub(fx(3), stonePerRegion) }]);
    let days = 1;
    for (; road.laid === 0 && days < 99; days++) work(world, home, 0);
    expect(days).toBe(Math.ceil(workPerRegion / aDay));
    expect(world.roads).toHaveLength(1);
  });

  it('goes on behind a road that is there already', () => {
    const { world, home, road } = laying();
    Object.assign(road, { laid: 0, work: fx(0) });
    world.roads = [];
    buildRoad(world, road.way[0] ?? 0, road.way[1] ?? 0);
    work(world, home, 50);
    expect([road.laid, road.work > 0, world.roads.length]).toEqual([1, true, 1]);
  });

  it('stops when the place at its end is gone', () => {
    const { world, home, road } = laying();
    const end = world.settlements.find(({ id }) => id === road.to);
    if (end) end.people = fx(0);
    live(world, 1);
    expect(home.road).toBeNull();
  });
});

describe('hide working', () => {
  /** What a village learns next that knows nearly all else, with hides in store. */
  const next = (cold: boolean, tier: 'camp' | 'village' = 'village'): string | null => {
    const left = ['hide_working', 'prospecting'];
    const world = village('normal');
    const [people] = world.civilisations;
    const [home] = world.settlements;
    const [store] = world.stores;
    if (!people || !home || !store) throw new Error('no people');
    home.tier = tier;
    for (const region of world.regions) region.temperature = 'mild';
    const far = world.regions.find(({ id, mix }) => id > 900 && mix[0]?.terrain === 'plains');
    if (far && cold) far.temperature = 'cold';
    const offered = data.technologies.filter((row) => row.offered && !left.includes(row.id));
    people.technologies = offered.map(({ id }) => id).sort();
    people.research = { technology: null, done: fx(0), next: null };
    store.goods = [...store.goods, { good: 'hides', amount: fx(30) }];
    store.goods.sort((a, b) => (a.good < b.good ? -1 : 1));
    live(world, 1);
    return people.research.technology ?? people.research.next;
  };

  it('is learned first by villages that know of cold land, and last by others', () => {
    expect(next(true)).toBe('hide_working');
    expect(next(false)).toBe('prospecting');
    expect(next(true, 'camp')).toBe('prospecting');
  });
});
