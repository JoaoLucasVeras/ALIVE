import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import type { Fx } from '../fx.ts';
import { add, fx, mul, sub, toNumber } from '../fx.ts';
import { yieldOn } from '../gathering.ts';
import { deserialize, serialize } from '../save/index.ts';
import { FOG } from '../region.ts';
import type { Settlement } from '../settlement.ts';
import { createSettlement } from '../settlement.ts';
import { step, TICKS_PER_DAY } from '../step.ts';
import { amountOf, createStore } from '../store.ts';
import type { World } from '../world.ts';
import { createWorld } from '../world.ts';
import { gather } from './gathering.ts';
import { livesByElders } from '../test-people.ts';

const data = loadGameData(gameData);
const HERE = 45;
const THERE = 46;

/** One place on land made for the test, where so many people gather each of these. */
function place(gatherers: Record<string, number>, lying = Object.keys(gatherers)) {
  const map = testMap();
  for (const [id, land] of map.regions.entries()) {
    if (id === HERE || id === THERE) land.resources = id === HERE ? [...lying].sort() : [];
  }
  const world = createWorld({ seed: 1, civilisations: 1 }, data, map);
  const home: Settlement = {
    ...createSettlement(0, 0, HERE),
    store: 0,
    buildings: gatherers.grain ? ['farm'] : [],
    jobs: Object.entries(gatherers).map(([resource, workers]) => ({
      kind: 'gather',
      resource,
      workers,
    })),
  };
  const store = createStore(0);
  world.settlements.push(home);
  world.stores.push(store);
  // Only what it takes to gather at all, and nothing that changes the numbers of the table.
  const first = data.resources.flatMap(({ technology }) => technology ?? []);
  world.civilisations[0]?.technologies.push(...new Set(first));
  const held = (good: string): number => toNumber(amountOf(store, good));
  return { world, home, held };
}
const deposit = (world: World, resource: string, region = HERE) => {
  const found = world.deposits.find((row) => row.region === region && row.resource === resource);
  if (!found) throw new Error(`no ${resource} in ${region}`);
  return found;
};

describe('what a day of gathering brings', () => {
  const inTheTable = data.resources.filter((row) => row.perWorkerPerDay !== null);

  it.each(inTheTable.map((row) => [row.id, row.perWorkerPerDay ?? 0]))(
    'one worker brings %s by the table',
    (id, amount) => {
      const { world, held } = place({ [id]: 1 });
      // Fields next to the place, as those under it give half.
      const beside = world.regions[THERE];
      if (beside) beside.fog = [FOG.visible];
      gather(world, data);
      expect(fx(held(id))).toBe(amount);
    },
  );

  it('three workers bring three times as much, and tools add their part', () => {
    const { world, home, held } = place({ wood: 3, stone: 2 });
    gather(world, data);
    expect([held('wood'), held('stone')]).toEqual([3, 1.2]);
    home.workRate = fx(1.25);
    gather(world, data);
    expect([held('wood'), held('stone')]).toEqual([6.75, 2.7]);
  });

  it('winter lessens food, with tools too', () => {
    const { world, home, held } = place({ berries: 4, wood: 1 });
    home.workRate = fx(1.25);
    world.tick = 50 * TICKS_PER_DAY;
    gather(world, data);
    expect([held('berries'), held('wood')]).toEqual([1.5, 1.25]);
  });

  it('nothing for what has no number yet', () => {
    const { world, held } = place({ amber: 3 });
    gather(world, data);
    expect(held('amber')).toBe(0);
  });
});

describe('the land', () => {
  it('gives no more than it has left', () => {
    const { world, held } = place({ wood: 5 });
    const forest = deposit(world, 'wood');
    forest.left = fx(7);
    gather(world, data);
    expect([held('wood'), forest.left]).toEqual([5, fx(2)]);
    gather(world, data);
    gather(world, data);
    expect([held('wood'), forest.left]).toEqual([7, 0]);
  });

  it('loses exactly what comes home', () => {
    const { world, home, held } = place({ wood: 7, game: 3, stone: 2 });
    home.workRate = fx(1.137);
    const before = world.deposits.reduce((sum: Fx, { left }) => add(sum, left), fx(0));
    for (let day = 0; day < 30; day++) gather(world, data);
    const after = world.deposits.reduce((sum: Fx, { left }) => add(sum, left), fx(0));
    expect(before - after).toBe(fx(held('wood')) + fx(held('game')) + fx(held('stone')));
  });

  it('never runs out of what has no deposit', () => {
    const { world, held } = place({ clay: 100 });
    let got = 0;
    // The store is emptied every night, so that there is always room.
    for (let day = 0; day < 50; day++) {
      gather(world, data);
      got += held('clay');
      world.stores[0]?.goods.pop();
    }
    expect(got).toBe(50 * 50);
  });

  it('is used where most is left, and then elsewhere', () => {
    const { world, home, held } = place({ wood: 10 });
    const near = deposit(world, 'wood');
    home.regions.push(THERE);
    world.deposits.push({ ...near, id: world.deposits.length, region: THERE, left: fx(6) });
    world.deposits.sort((a, b) => a.region - b.region || (a.resource < b.resource ? -1 : 1));
    near.left = fx(3);
    gather(world, data);
    expect(held('wood')).toBe(9);
    const far = deposit(world, 'wood', THERE);
    [near.left, far.left] = [fx(100), fx(106)];
    gather(world, data);
    expect([near.left, far.left]).toEqual([fx(100), fx(96)]);
    gather(world, data);
    expect([near.left, far.left]).toEqual([fx(90), fx(96)]);
  });

  it('only gives what lies in the regions of the place', () => {
    const { world, home, held } = place({ wood: 1, clay: 1 }, ['stone']);
    gather(world, data);
    expect(home.regions).toEqual([HERE]);
    expect([held('wood'), held('clay')]).toEqual([0, 0]);
  });
});

describe('who can gather', () => {
  it('needs the technology first, such as nets for fish', () => {
    const { world, held } = place({ fish: 2 });
    const [people] = world.civilisations;
    if (people) people.technologies = [];
    gather(world, data);
    expect([held('fish'), deposit(world, 'fish').left]).toEqual([0, fx(400)]);
    people?.technologies.push('fishing_nets');
    gather(world, data);
    expect(held('fish')).toBe(2);
  });

  it('includes independent peoples, for what needs no technology', () => {
    const { world, home, held } = place({ fish: 1, berries: 1 });
    home.civ = null;
    gather(world, data);
    expect([held('fish'), held('berries')]).toEqual([0, 1.2]);
  });

  it('leaves a place without a store as it is', () => {
    const { world, home } = place({ wood: 5 });
    home.store = null;
    const before = deserialize(serialize(world));
    gather(world, data);
    expect(world).toEqual(before);
  });

  it('refuses a resource that does not exist', () => {
    expect(() => gather(place({ mithril: 1 }).world, data)).toThrow('mithril');
  });
});

describe('hides', () => {
  it('come home with game, one for every four', () => {
    const { world, home, held } = place({ game: 5 });
    gather(world, data);
    expect([held('game'), held('hides')]).toEqual([4, 1]);
    home.workRate = fx(1.25);
    gather(world, data);
    expect([held('game'), held('hides')]).toEqual([9, 2.25]);
  });

  it('are fewer when there is less to catch, and in winter', () => {
    const { world, held } = place({ game: 5 });
    deposit(world, 'game').left = fx(1);
    gather(world, data);
    expect([held('game'), held('hides')]).toEqual([1, 0.25]);
    deposit(world, 'game').left = fx(400);
    world.tick = 50 * TICKS_PER_DAY;
    gather(world, data);
    expect([held('game'), held('hides')]).toEqual([3, 0.75]);
  });

  it('do not come with anything else', () => {
    const { world, held } = place({ wood: 5, berries: 5, meat: 5 });
    gather(world, data);
    expect(held('hides')).toBe(0);
  });
});

it('in a whole day people get jobs, take tools, and gather before they eat and food spoils', () => {
  const { world, home, held } = place({ berries: 1 });
  livesByElders(world);
  home.people = fx(10);
  home.plan = [{ kind: 'gather', resource: 'berries', share: fx(1) }];
  world.stores[0]?.goods.push({ good: 'flint_tools', amount: fx(1) });
  step(world, data);
  const berries = data.resources.find(({ id }) => id === 'berries');
  if (!berries) throw new Error('no berries');
  const each = yieldOn(0, berries, data) ?? fx(0);
  expect(home.workRate).toBe(fx(1.25));
  expect(fx(held('berries'))).toBe(mul(sub(mul(mul(each, fx(6)), fx(1.25)), fx(4)), fx(0.98)));
  expect([held('flint_tools'), home.hungryDays]).toEqual([0.8, 0]);
});
