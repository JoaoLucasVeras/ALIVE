import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import type { Fx } from '../fx.ts';
import { fx } from '../fx.ts';
import { buildRoad, cutRoad } from '../roads.ts';
import { deserialize, serialize } from '../save/index.ts';
import type { Settlement } from '../settlement.ts';
import { createSettlement } from '../settlement.ts';
import { homesByStore, openStore, roomOf } from '../storage.ts';
import { amountOf, putIn } from '../store.ts';
import type { World } from '../world.ts';
import { createWorld } from '../world.ts';
import { gather } from './gathering.ts';
import { spoil } from './spoilage.ts';
import { keepStores } from './stores.ts';

const data = loadGameData(gameData);

/** A place on region 45, 46, 47 and so on, side by side, each with its own store. */
interface Place {
  people?: number;
  storehouses?: number;
  goods?: Record<string, number>;
  civ?: number | null;
}
function places(...all: Place[]): World {
  const world = createWorld({ seed: 1, civilisations: 3 }, data, testMap());
  all.forEach(({ people = 10, storehouses = 0, goods = {}, civ = 0 }, id) => {
    const home: Settlement = {
      ...createSettlement(id, civ, 45 + id),
      people: fx(people),
      buildings: Array.from({ length: storehouses }, () => 'storehouse'),
    };
    world.settlements.push(home);
    const store = openStore(world, home);
    for (const [good, amount] of Object.entries(goods)) putIn(store, good, fx(amount));
  });
  return world;
}
const knowing = (world: World, ...technologies: string[]): World => {
  world.civilisations[0]?.technologies.push(...technologies);
  return world;
};
/** Which store each place uses, and what is in the stores. */
const uses = (world: World) => world.settlements.map(({ store }) => store);
const held = (world: World, good: string): Fx[] =>
  world.stores.map((store) => amountOf(store, good));
const sum = (amounts: Fx[]): number => amounts.reduce((a, b) => a + b, 0);
const room = (world: World, good: string, store = 0): Fx =>
  roomOf(world, homesByStore(world).get(store) ?? [], data)(good);

describe('a road', () => {
  it('makes one store of two, with everything in it', () => {
    const world = places({ goods: { berries: 20, wood: 5 } }, { goods: { berries: 12, stone: 7 } });
    keepStores(world, data);
    expect(uses(world)).toEqual([0, 1]);
    buildRoad(world, 45, 46);
    keepStores(world, data);
    expect(uses(world)).toEqual([0, 0]);
    expect(world.stores).toEqual([
      {
        id: 0,
        goods: [
          { good: 'berries', amount: fx(32) },
          { good: 'stone', amount: fx(7) },
          { good: 'wood', amount: fx(5) },
        ],
      },
    ]);
  });

  it('that is cut splits the store by how many people live on each side', () => {
    const world = places({ people: 20, goods: { wood: 30 } }, { people: 10, goods: { wood: 30 } });
    buildRoad(world, 45, 46);
    keepStores(world, data);
    cutRoad(world, 45, 46);
    keepStores(world, data);
    expect(uses(world)).toEqual([0, 1]);
    expect(held(world, 'wood')).toEqual([fx(40), fx(20)]);
  });

  it('that is cut leaves places together that another road still joins', () => {
    const world = places({ goods: { wood: 40 } }, {}, {});
    // 60 touches 45 and 46.
    for (const [a, b] of [
      [45, 46],
      [46, 47],
      [45, 60],
      [46, 60],
    ] as const)
      buildRoad(world, a, b);
    keepStores(world, data);
    cutRoad(world, 45, 46);
    keepStores(world, data);
    expect(uses(world)).toEqual([0, 0, 0]);
    cutRoad(world, 46, 60);
    keepStores(world, data);
    expect(uses(world)).toEqual([0, 1, 1]);
    expect(sum(held(world, 'wood'))).toBe(fx(40));
  });

  it('can be cut on one side and built on the other on the same day', () => {
    const world = places({ goods: { wood: 30 } }, {}, { goods: { wood: 8 } });
    buildRoad(world, 45, 46);
    keepStores(world, data);
    cutRoad(world, 45, 46);
    buildRoad(world, 46, 47);
    keepStores(world, data);
    expect(uses(world)).toEqual([0, 1, 1]);
    expect(held(world, 'wood')).toEqual([fx(15), fx(23)]);
  });

  it('does not join the stores of two peoples, or of independent places', () => {
    const world = places({ civ: 0 }, { civ: 1 }, { civ: null }, { civ: null }, { civ: 0 });
    for (let region = 45; region < 49; region++) buildRoad(world, region, region + 1);
    keepStores(world, data);
    expect(uses(world)).toEqual([0, 1, 2, 3, 0]);
  });

  it('leaves out a place that has no store yet', () => {
    const world = places({ goods: { wood: 10 } }, {});
    world.settlements.push(createSettlement(2, 0, 47));
    for (const region of [45, 46]) buildRoad(world, region, region + 1);
    keepStores(world, data);
    expect(uses(world)).toEqual([0, 0, null]);
  });
});

describe('dividing a store', () => {
  const joined = (...all: Place[]): World => {
    const world = places(...all);
    for (let i = 1; i < all.length; i++) buildRoad(world, 44 + i, 45 + i);
    keepStores(world, data);
    return world;
  };
  const parted = (world: World): World => {
    world.roads = [];
    keepStores(world, data);
    return world;
  };

  it('gives what does not fit on one side to the other, so nothing is lost', () => {
    const world = joined({ storehouses: 1, goods: { wood: 200 } }, { people: 30 });
    expect(held(parted(world), 'wood')).toEqual([fx(150), fx(50)]);
  });

  it('loses not even a thousandth, for any amounts', () => {
    for (let i = 1; i <= 60; i++) {
      const goods = { wood: i / 1000, clay: Math.round(i * 2333) / 1000, stone: 150 };
      const world = joined({ people: 7, storehouses: 1, goods }, { people: 11.5 }, { people: i });
      parted(world);
      expect(world.stores.length).toBe(3);
      for (const [good, amount] of Object.entries(goods)) {
        expect(sum(held(world, good))).toBe(fx(amount));
      }
    }
  });

  it('gives an empty place nothing, unless the rest is full or everybody is gone', () => {
    const goods = { wood: 40 };
    expect(held(parted(joined({ goods }, { people: 0 })), 'wood')).toEqual([fx(40), 0]);
    const full = joined({ goods: { wood: 50 } }, { people: 0, goods: { wood: 30 } });
    expect(held(parted(full), 'wood')).toEqual([fx(50), fx(30)]);
    const gone = joined({ people: 0, goods }, { people: 0 });
    expect(held(parted(gone), 'wood')).toEqual([fx(20), fx(20)]);
  });
});

describe('the room in a store', () => {
  it('is a little without a storehouse, and 200 for each one', () => {
    expect(room(places({}), 'wood')).toBe(data.defaults.storage.placeHoldsOfEachGood);
    expect(room(places({ storehouses: 1 }), 'wood')).toBe(fx(200));
    expect(room(places({ storehouses: 3 }), 'berries')).toBe(fx(600));
  });

  it('adds up for places that share a store', () => {
    const world = places({ storehouses: 2 }, {});
    buildRoad(world, 45, 46);
    keepStores(world, data);
    expect(room(world, 'wood')).toBe(fx(450));
  });

  it('grows for food only, by half with baskets and twice with pottery', () => {
    const foods = [...data.resources, ...data.goods].filter(({ food }) => food !== null);
    for (const [known, factor] of [
      [['basket_weaving'], 1.5],
      [['pottery'], 2],
      [['basket_weaving', 'pottery'], 3],
    ] as const) {
      const world = knowing(places({ storehouses: 1 }), ...known);
      for (const { id } of foods) expect(room(world, id)).toBe(fx(200 * factor));
      for (const id of ['wood', 'flint_tools', 'pottery']) expect(room(world, id)).toBe(fx(200));
    }
  });

  it('knows technologies that exist in the design', () => {
    const ids = data.technologies.map(({ id }) => id);
    expect(ids).toEqual(expect.arrayContaining(['basket_weaving', 'pottery']));
  });

  it('cannot be passed: what is too much is lost, for each good by itself', () => {
    const world = places({ storehouses: 1, goods: { wood: 200, stone: 60, berries: 10 } });
    for (const home of world.settlements) home.buildings = [];
    keepStores(world, data);
    expect(world.stores[0]?.goods.map(({ amount }) => amount)).toEqual([fx(10), fx(50), fx(50)]);
  });

  it('stops gatherers, and the forest keeps what did not fit', () => {
    const world = places({ goods: { wood: 48 } });
    const forest = world.deposits.find(({ resource }) => resource === 'wood');
    const [home] = world.settlements;
    if (!forest || !home) throw new Error('no forest');
    home.regions = [forest.region];
    home.jobs = [{ kind: 'gather', resource: 'wood', workers: 6 }];
    gather(world, data);
    expect([held(world, 'wood'), forest.size - forest.left]).toEqual([[fx(50)], fx(2)]);
    gather(world, data);
    expect(forest.size - forest.left).toBe(fx(2));
  });
});

describe('food goes bad', () => {
  const everyFood = [...data.resources, ...data.goods].filter(({ food }) => food !== null);

  it.each([
    ['game', 97],
    ['fish', 97],
    ['meat', 97],
    ['milk', 96],
    ['berries', 98],
    ['bread', 98],
    ['grain', 99.5],
    ['wild_grain', 99.5],
    ['smoked_food', 99.5],
    ['salted_food', 99.9],
    ['canned_food', 100],
  ])('of 100 %s, %d are left the next day', (good, left) => {
    const world = places({ goods: { [good]: 100 } });
    spoil(world, data);
    expect(held(world, good)).toEqual([fx(left)]);
  });

  it('half as fast with pottery, for every food', () => {
    for (const { id, spoilsPercentPerDay } of everyFood) {
      const world = knowing(places({ goods: { [id]: 100 } }), 'pottery');
      spoil(world, data);
      expect(held(world, id)).toEqual([fx(100) - (spoilsPercentPerDay ?? 0) / 2]);
    }
  });

  it('and nothing else does', () => {
    const goods = { wood: 50, stone: 50, hides: 50, flint_tools: 5 };
    const world = places({ goods });
    const before = serialize(world);
    spoil(world, data);
    expect(serialize(world)).toBe(before);
  });

  it('to the last crumb', () => {
    const world = places({ goods: { game: 0.03 } });
    for (let day = 0; day < 30; day++) spoil(world, data);
    expect(world.stores[0]?.goods).toEqual([]);
  });
});

it('a place gets its store once', () => {
  const world = places({});
  const [home] = world.settlements;
  expect(() => home && openStore(world, home)).toThrow('has a store already');
});

it('roads and shared stores come back from a save', () => {
  const world = places({ goods: { wood: 10 } }, {});
  buildRoad(world, 45, 46);
  keepStores(world, data);
  const back = deserialize(serialize(world));
  for (const one of [world, back]) {
    cutRoad(one, 45, 46);
    keepStores(one, data);
  }
  expect(back).toEqual(world);
});
