import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import * as rng from '@alive/data/rng';
import { distance } from '@alive/hex';
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { canFind } from './deposit.ts';
import { fx } from './fx.ts';
import { hashWorld } from './hash-world.ts';
import type { Fog } from './region.ts';
import { FOG, setClaim } from './region.ts';
import { viewRegion } from './region-view.ts';
import { createSettlement } from './settlement.ts';
import { lookAround, reveal, updateSight } from './sight.ts';
import { step, TICKS_PER_DAY } from './step.ts';
import { createScout } from './mover.ts';
import type { World } from './world.ts';
import { createWorld } from './world.ts';

const data = loadGameData(gameData);
/** 14 regions wide and 10 high, so region 63 is column 7 of row 4. */
const newWorld = (civilisations = 3): World =>
  createWorld({ seed: 1, civilisations }, data, { ...testMap(), starts: [] });

function at<T>(list: readonly T[], id: number): T {
  const found = list[id];
  if (found === undefined) throw new RangeError(`Nothing at ${id}`);
  return found;
}
/** The regions a people knows in this way. */
const known = (world: World, civ: number, fog: Fog): number[] =>
  world.regions.filter((region) => region.fog[civ] === fog).map(({ id }) => id);
const inSight = (world: World, civ = 0): number[] => known(world, civ, FOG.visible);
const remembered = (world: World, civ = 0): number[] => known(world, civ, FOG.seen);
/** Every region within so many steps of one of these, worked out in another way than the game. */
const within = (world: World, steps: number, from: readonly number[]): number[] =>
  world.regions
    .filter((region) => from.some((id) => distance(region, at(world.regions, id)) <= steps))
    .map(({ id }) => id);
const own = (world: World, civ: number, ids: readonly number[]): void =>
  ids.forEach((id) => (at(world.regions, id).owner = civ));
const camp = (world: World, civ: number | null, region: number): void =>
  void world.settlements.push(createSettlement(world.settlements.length, civ, region));
const scout = (world: World, civ: number, region: number): void =>
  void world.movers.push(createScout(world.movers.length, civ, region));
const playDay = (world: World): void => {
  for (let i = 0; i < TICKS_PER_DAY; i++) step(world, data);
};

describe('what a people sees by itself', () => {
  it('is nothing, when it has nothing', () => {
    const world = newWorld();
    playDay(world);
    for (const civ of [0, 1, 2]) expect(known(world, civ, FOG.unknown)).toHaveLength(140);
  });

  it('land it holds: 1 region past the border', () => {
    const world = newWorld();
    own(world, 0, [63, 64, 65]);
    updateSight(world, data);
    expect(inSight(world)).toEqual(within(world, 1, [63, 64, 65]));
    expect(inSight(world)).toHaveLength(13);
    expect(inSight(world, 1)).toEqual([]);
  });

  it('a settlement: 2 regions around it', () => {
    const world = newWorld();
    camp(world, 0, 63);
    updateSight(world, data);
    expect(inSight(world)).toEqual(within(world, 2, [63]));
    expect(inSight(world)).toHaveLength(19);
  });

  it('a settlement over several regions: 2 around each of them', () => {
    const world = newWorld();
    camp(world, 0, 63);
    at(world.settlements, 0).regions.push(64, 50);
    updateSight(world, data);
    expect(inSight(world)).toEqual(within(world, 2, [63, 64, 50]));
  });

  it('a scout: 2 regions around them', () => {
    const world = newWorld();
    scout(world, 1, 63);
    updateSight(world, data);
    expect(inSight(world, 1)).toEqual(within(world, 2, [63]));
    expect(inSight(world, 0)).toEqual([]);
  });

  it('all of these together, for each people apart', () => {
    const world = newWorld();
    own(world, 0, [30, 31]);
    camp(world, 0, 31);
    scout(world, 0, 107);
    camp(world, 1, 38);
    updateSight(world, data);
    const expected = [...within(world, 1, [30, 31]), ...within(world, 2, [31, 107])];
    expect(inSight(world)).toEqual([...new Set(expected)].sort((a, b) => a - b));
    expect(inSight(world, 1)).toEqual(within(world, 2, [38]));
  });

  it('is right from every region, also in the corners and along the edges', () => {
    for (let id = 0; id < 140; id++) {
      const world = newWorld(2);
      camp(world, 0, id);
      own(world, 1, [id]);
      updateSight(world, data);
      expect(inSight(world, 0)).toEqual(within(world, 2, [id]));
      expect(inSight(world, 1)).toEqual(within(world, 1, [id]));
    }
  });

  it('small independent peoples show nobody anything', () => {
    const world = newWorld();
    camp(world, null, 63);
    updateSight(world, data);
    for (const civ of [0, 1, 2]) expect(inSight(world, civ)).toEqual([]);
  });

  it('follows the numbers of the design data', () => {
    const world = newWorld();
    own(world, 0, [63]);
    camp(world, 1, 63);
    scout(world, 2, 63);
    updateSight(world, { defaults: { sight: { ownedRegion: 0, settlement: 1, scout: 4 } } });
    expect([0, 1, 2].map((civ) => inSight(world, civ))).toEqual(
      [0, 1, 4].map((steps) => within(world, steps, [63])),
    );
  });
});

describe('what a people remembers', () => {
  it('land it saw before stays seen, and comes back in sight when it returns', () => {
    const world = newWorld();
    scout(world, 0, 45);
    playDay(world);
    const first = inSight(world);
    at(world.movers, 0).region = 94;
    playDay(world);
    expect(inSight(world)).toEqual(within(world, 2, [94]));
    expect(remembered(world)).toEqual(first.filter((id) => !inSight(world).includes(id)));
    world.movers = [];
    for (let day = 0; day < 100; day++) playDay(world);
    expect(inSight(world)).toEqual([]);
    expect(remembered(world)).toEqual(within(world, 2, [45, 94]));
    scout(world, 0, 45);
    playDay(world);
    expect(inSight(world)).toEqual(first);
  });

  it('lost land and a settlement that is gone are remembered too', () => {
    const world = newWorld();
    own(world, 0, [63]);
    camp(world, 0, 63);
    updateSight(world, data);
    own(world, 1, [63]);
    world.settlements = [];
    updateSight(world, data);
    expect(inSight(world)).toEqual([]);
    expect(remembered(world)).toEqual(within(world, 2, [63]));
    expect(inSight(world, 1)).toEqual(within(world, 1, [63]));
  });
});

describe('peoples who share their maps', () => {
  const together = (): World => {
    const world = newWorld();
    camp(world, 0, 30);
    camp(world, 1, 38);
    camp(world, 2, 107);
    return world;
  };

  it('see through each other’s eyes, and learn what the other remembers', () => {
    const world = together();
    reveal(world, 1, [138, 139]);
    at(world.civilisations, 0).mapsFrom = [1];
    updateSight(world, data);
    expect(inSight(world)).toEqual(within(world, 2, [30, 38]));
    expect(remembered(world)).toEqual([138, 139]);
  });

  it('share one way only, unless both do', () => {
    const world = together();
    at(world.civilisations, 0).mapsFrom = [1];
    updateSight(world, data);
    expect(inSight(world, 1)).toEqual(within(world, 2, [38]));
    at(world.civilisations, 1).mapsFrom = [0];
    updateSight(world, data);
    expect(inSight(world, 1)).toEqual(inSight(world, 0));
  });

  it('keep the land on their map when they stop sharing, but no longer see it', () => {
    const world = together();
    at(world.civilisations, 0).mapsFrom = [1];
    updateSight(world, data);
    at(world.civilisations, 0).mapsFrom = [];
    updateSight(world, data);
    expect(inSight(world)).toEqual(within(world, 2, [30]));
    const shared = within(world, 2, [38]);
    expect(remembered(world)).toEqual(shared.filter((id) => !inSight(world).includes(id)));
  });

  it('do not lend out what a third people shows them, only what is on their map', () => {
    const world = together();
    at(world.civilisations, 0).mapsFrom = [1];
    at(world.civilisations, 1).mapsFrom = [2];
    updateSight(world, data);
    expect(inSight(world, 1)).toEqual(within(world, 2, [38, 107]));
    expect(inSight(world, 0)).toEqual(within(world, 2, [30, 38]));
    expect(remembered(world, 0)).toEqual([]);
    updateSight(world, data);
    expect(inSight(world, 0)).toEqual(within(world, 2, [30, 38]));
    const third = within(world, 2, [107]);
    expect(remembered(world, 0)).toEqual(third.filter((id) => !inSight(world, 0).includes(id)));
  });

  it('get the same whichever people comes first', () => {
    // A chain of sharing, and the same chain with the peoples numbered the other way round.
    const chain = (order: readonly number[]): World => {
      const world = newWorld();
      [30, 38, 107].forEach((region, i) => camp(world, at(order, i), region));
      at(world.civilisations, at(order, 0)).mapsFrom = [at(order, 1)];
      at(world.civilisations, at(order, 1)).mapsFrom = [at(order, 2)];
      for (let day = 0; day < 3; day++) updateSight(world, data);
      return world;
    };
    const [one, other] = [chain([0, 1, 2]), chain([2, 1, 0])];
    for (const region of one.regions) {
      expect([...region.fog].reverse()).toEqual(at(other.regions, region.id).fog);
    }
  });
});

describe('helpers for later steps', () => {
  it('looking around during the day misses no land that is passed', () => {
    const world = newWorld();
    scout(world, 0, 43);
    step(world, data);
    for (const region of [44, 45, 46, 47, 48, 49]) lookAround(world, 0, region, 2);
    at(world.movers, 0).region = 49;
    const way = within(world, 2, [43, 44, 45, 46, 47, 48, 49]);
    expect(inSight(world)).toEqual(way);
    playDay(world);
    expect(inSight(world)).toEqual(within(world, 2, [49]));
    expect([...inSight(world), ...remembered(world)].sort((a, b) => a - b)).toEqual(way);
  });

  it('revealed land goes on the map, but is not in sight', () => {
    const world = newWorld();
    camp(world, 0, 63);
    updateSight(world, data);
    // As cartography will do with coasts.
    const coasts = world.regions.filter(({ coast }) => coast).map(({ id }) => id);
    reveal(world, 0, coasts);
    expect(inSight(world)).toEqual(within(world, 2, [63]));
    expect(remembered(world)).toEqual(coasts.filter((id) => !inSight(world).includes(id)));
    expect(known(world, 1, FOG.unknown)).toHaveLength(140);
    const before = hashWorld(world);
    reveal(world, 0, coasts);
    expect(hashWorld(world)).toBe(before);
  });

  it('refuse a region or people that does not exist', () => {
    const world = newWorld();
    expect(() => reveal(world, 0, [140])).toThrow('No region 140');
    expect(() => reveal(world, 3, [5])).toThrow('people 3');
    expect(() => lookAround(world, 0, -1, 2)).toThrow('No region -1');
    expect(() => lookAround(world, 3, 5, 2)).toThrow('people 3');
    expect(() => viewRegion(world, 0, 140, data)).toThrow('No region 140');
    expect(() => viewRegion(world, 3, 5, data)).toThrow('people 3');
  });
});

describe('what a people may be told about a region', () => {
  /** A region with stone and hidden tin, held by people 1. */
  const TIN = 80;
  const ready = (): World => {
    const world = newWorld();
    own(world, 1, [TIN]);
    setClaim(at(world.regions, TIN), 1, fx(5));
    return world;
  };

  it('nothing, when it never saw it', () => {
    expect(viewRegion(ready(), 0, TIN, data)).toBeNull();
  });

  it('the land but not who holds it, when it only remembers it', () => {
    const world = ready();
    reveal(world, 0, [TIN]);
    const view = viewRegion(world, 0, TIN, data);
    expect(view?.now).toBeNull();
    expect(view?.land).toEqual({ ...at(testMap().regions, TIN), resources: ['stone'] });
    // Nothing on it changes, whatever happens there.
    own(world, 2, [TIN]);
    expect(viewRegion(world, 0, TIN, data)).toEqual(view);
  });

  it('who holds it and what is left there, when it is in sight', () => {
    const world = ready();
    lookAround(world, 0, TIN, 0);
    expect(viewRegion(world, 0, TIN, data)?.now).toEqual({
      owner: 1,
      claims: [{ civ: 1, strength: 5000 }],
      fertility: fx(1),
      hardship: null,
      deposits: [expect.objectContaining({ resource: 'stone', left: fx(2000) })],
    });
  });

  it('hidden ore only with its technology, and then on remembered land too', () => {
    const world = ready();
    at(world.civilisations, 0).technologies = ['prospecting'];
    expect(viewRegion(world, 0, TIN, data)).toBeNull();
    reveal(world, 0, [TIN]);
    expect(viewRegion(world, 0, TIN, data)?.land.resources).toEqual(['stone', 'tin_ore']);
    lookAround(world, 0, TIN, 0);
    const deposits = viewRegion(world, 0, TIN, data)?.now?.deposits ?? [];
    expect(deposits.map(({ resource }) => resource)).toEqual(['stone', 'tin_ore']);
    lookAround(world, 2, TIN, 0);
    expect(viewRegion(world, 2, TIN, data)?.now?.deposits).toHaveLength(1);
  });
});

describe('a people that just begins sees wood, stone, clay and food', () => {
  const foods = data.resources.filter(({ food }) => food !== null).map(({ id }) => id);
  const shapes = ['continent', 'continents', 'islands'] as const;
  // In groups of 5, because making a world takes a while on a slow computer.
  const groups = shapes.flatMap((shape) => [1, 6, 11, 16].map((first) => ({ shape, first })));

  it.each(groups)('$shape, 5 worlds from seed $first', ({ shape, first }) => {
    for (let seed = first; seed < first + 5; seed++) {
      const world = createWorld({ seed, civilisations: 3, size: 'small', shape }, data);
      world.starts.forEach((start, civ) => camp(world, civ, start));
      updateSight(world, data);
      for (const people of world.civilisations) {
        const seen = inSight(world, people.id);
        expect(seen).toEqual(within(world, 2, [at(world.starts, people.id)]));
        const found = new Set(
          seen.flatMap((id) => viewRegion(world, people.id, id, data)?.land.resources ?? []),
        );
        for (const need of ['wood', 'stone', 'clay']) expect(found).toContain(need);
        expect(foods.some((id) => found.has(id))).toBe(true);
        expect([...found].every((id) => canFind(people, id, data))).toBe(true);
      }
    }
  });
});

it('a busy world matches a slow and simple count, day after day', () => {
  const world = createWorld({ seed: 9, civilisations: 3, size: 'small' }, data);
  const luck = rng.createStream(9, 'sight test');
  const any = (): number => rng.int(luck, world.regions.length);
  for (let civ = 0; civ < 3; civ++) {
    for (let i = 0; i < 3; i++) camp(world, civ, any());
    for (let i = 0; i < 2; i++) scout(world, civ, any());
  }
  const ever = world.civilisations.map(() => new Set<number>());
  for (let day = 0; day < 15; day++) {
    for (let i = 0; i < 20; i++) at(world.regions, any()).owner = rng.int(luck, 3);
    for (const mover of world.movers) mover.region = any();
    updateSight(world, data);
    for (let civ = 0; civ < 3; civ++) {
      const held = world.regions.filter(({ owner }) => owner === civ).map(({ id }) => id);
      const centres = world.settlements.filter((s) => s.civ === civ).flatMap((s) => s.regions);
      const scouts = world.movers.filter((row) => row.civ === civ).map(({ region }) => region);
      const now = new Set([
        ...within(world, 1, held),
        ...within(world, 2, [...centres, ...scouts]),
      ]);
      now.forEach((id) => at(ever, civ).add(id));
      expect(inSight(world, civ)).toEqual([...now].sort((a, b) => a - b));
      expect(inSight(world, civ).length + remembered(world, civ).length).toBe(at(ever, civ).size);
    }
  }
});
