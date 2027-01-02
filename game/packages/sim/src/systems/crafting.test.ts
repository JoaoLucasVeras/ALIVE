import type { Recipe } from '@alive/data';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { workPerBatch } from '../crafting.ts';
import { fx, toNumber } from '../fx.ts';
import { hashWorld } from '../hash-world.ts';
import { deserialize, serialize } from '../save/index.ts';
import type { Settlement } from '../settlement.ts';
import { createSettlement } from '../settlement.ts';
import { step, TICKS_PER_DAY } from '../step.ts';
import { amountOf, createStore, putIn } from '../store.ts';
import { livesByElders } from '../test-people.ts';
import { createWorld } from '../world.ts';
import { craft } from './crafting.ts';
import { WITHOUT_AI } from './index.ts';

const data = loadGameData(gameData);
const recipe = (id: string): Recipe => {
  const found = data.recipes.find((row) => row.id === id);
  if (!found) throw new Error(`no recipe ${id}`);
  return found;
};
const eraOf = ({ technology }: Recipe) =>
  data.technologies.find(({ id }) => id === technology)?.era ?? '';

/** One place that knows everything, where so many people make each of these goods. */
function place(
  crafters: Record<string, number>,
  goods: Record<string, number> = {},
  buildings: string[] = Object.keys(crafters).map((id) => recipe(id).building),
) {
  const world = createWorld({ seed: 1, civilisations: 1 }, data, testMap());
  const home: Settlement = { ...createSettlement(0, 0, 45), store: 0, buildings };
  const employ = (now: Record<string, number>): void => {
    home.jobs = Object.entries(now).map(([id, workers]) => ({
      ...{ kind: 'craft', recipe: id, workers },
    }));
  };
  employ(crafters);
  const store = createStore(0);
  for (const [good, amount] of Object.entries(goods)) putIn(store, good, fx(amount));
  world.settlements.push(home);
  world.stores.push(store);
  world.civilisations[0]?.technologies.push(...data.technologies.map(({ id }) => id));
  const held = (good: string): number => toNumber(amountOf(store, good));
  const days = (count: number): void => {
    for (let i = 0; i < count; i++) craft(world, data);
  };
  const stopped = (id: string) => home.making.find((row) => row.recipe === id)?.stopped;
  return { world, home, store, held, days, stopped, employ };
}

describe('every recipe', () => {
  const made = data.recipes.filter((row) => workPerBatch(row, data) !== null);
  const days = { stone: 2, bronze: 2, iron: 1.5, medieval: 1.5, renaissance: 1 };

  it('of the first five eras can be made, and the later ones have no number yet', () => {
    const later = data.recipes.filter((row) => !made.includes(row));
    expect(new Set(made.map(eraOf))).toEqual(new Set(Object.keys(days)));
    expect(new Set(later.map(eraOf))).toEqual(new Set(['industrial', 'modern']));
    // What wears out slowly needs a rule before one of its recipes can be made.
    expect(made.flatMap(({ ways }) => ways.flatMap((way) => way.inputs)).some((i) => i.wears)).toBe(
      false,
    );
  });

  it.each(made.map((row) => [eraOf(row), row.id]))('%s: %s', (era, id) => {
    const { makes, qty, ways, building } = recipe(id);
    const inputs = ways[0]?.inputs ?? [];
    // Exactly enough for one batch, of the first good that will do.
    const goods = Object.fromEntries(inputs.map((row) => [row.goods[0] ?? '', toNumber(row.qty)]));
    const people = data.buildings.find((row) => row.id === building)?.workers ?? 0;
    const time = days[era as keyof typeof days];
    const { home, store, days: pass, stopped } = place({ [id]: people }, goods);
    // One day short of the end nothing is there yet, and the materials are gone.
    pass(Math.ceil(time) - 1);
    if (time > 1) expect(store.goods).toEqual([]);
    pass(1);
    expect(store.goods).toEqual([{ good: makes, amount: qty }]);
    // Now everything is used up.
    pass(1);
    expect(store.goods).toEqual([{ good: makes, amount: qty }]);
    expect(home.making.map(({ work }) => work)).toEqual([0]);
    expect(stopped(id)).toEqual({ why: 'materials', missing: inputs.map((row) => row.goods) });
  });

  it('without a number is left alone', () => {
    const { days: pass, held, stopped } = place({ cement: 5 }, { stone: 20, coal: 20 });
    pass(10);
    expect([held('stone'), held('cement')]).toEqual([20, 0]);
    expect(stopped('cement')).toEqual({ why: 'technology' });
  });
});

describe('how fast it goes', () => {
  const lots = { stone: 45, wood: 45 };

  it.each([
    [1, 5],
    [2, 10],
    [5, 25],
    [6, 25],
    [40, 25],
  ])('%i people in one hut make %i flint tools in ten days', (people, tools) => {
    const { days, held, stopped } = place({ flint_tools: people }, lots);
    days(10);
    expect(held('flint_tools')).toBe(tools);
    expect(stopped('flint_tools')).toEqual(people > 5 ? { why: 'building' } : null);
  });

  it('a second hut has places for five more', () => {
    const huts = ['knappers_hut', 'knappers_hut'];
    const { days, held, stopped } = place({ flint_tools: 8 }, lots, huts);
    days(10);
    expect([held('flint_tools'), stopped('flint_tools')]).toEqual([40, null]);
  });

  it('goods from one building share its places, the first in the plan first', () => {
    const goods = { bronze: 40, iron: 40, wood: 45 };
    const { days, held, stopped } = place({ iron_tools: 3, bronze_tools: 4 }, goods, ['smithy']);
    days(6);
    // Three make 6 × 3 ÷ 1.5 iron tools. Only two of the four have a place for bronze.
    expect([held('iron_tools'), held('bronze_tools')]).toEqual([12, 6]);
    expect([stopped('iron_tools'), stopped('bronze_tools')]).toEqual([null, { why: 'building' }]);
  });

  it('good tools make it faster, and no work is lost between days', () => {
    const { home, days, held } = place({ flint_tools: 1 }, lots);
    home.workRate = fx(1.25);
    days(16);
    expect(held('flint_tools')).toBe(10);
    home.workRate = fx(1.137);
    days(1000);
    expect(held('flint_tools')).toBe(45);
  });

  it('a mill needs two people, so one alone takes twice as long', () => {
    const one = place({ flour: 1 }, { grain: 40 });
    const two = place({ flour: 2 }, { grain: 40 });
    one.days(8);
    two.days(8);
    expect([one.held('flour'), two.held('flour')]).toEqual([2, 4]);
  });
});

describe('by hand', () => {
  const handMade = data.recipes.filter((row) => row.byHand);

  it('is for bricks, cut stone, iron and planks', () => {
    expect(handMade.map(({ id }) => id)).toEqual(['bricks', 'cut_stone', 'iron', 'planks']);
  });

  it.each(handMade.map(({ id }) => [id]))('%s take four times as long', (id) => {
    const { ways } = recipe(id);
    const goods = Object.fromEntries(
      (ways[0]?.inputs ?? []).map((row) => [row.goods[0] ?? '', 45]),
    );
    const inside = place({ [id]: 2 }, goods);
    const byHand = place({ [id]: 2 }, goods, ['house']);
    const time = toNumber(workPerBatch(recipe(id), data) ?? fx(0)) / 2;
    inside.days(12);
    byHand.days(12);
    expect(inside.held(id)).toBe(12 / time);
    expect(byHand.held(id)).toBe(12 / time / 4);
    expect(byHand.stopped(id)).toBeNull();
    // The same materials for each.
    for (const { goods: any, qty } of ways[0]?.inputs ?? []) {
      expect(byHand.held(any[0] ?? '')).toBe(45 - (12 / time / 4) * toNumber(qty));
    }
  });

  it('is what people do who find no place in the building', () => {
    const { days, held, stopped } = place({ bricks: 9 }, { clay: 50, charcoal: 50 });
    days(4);
    // Five inside, and four outside who count for one.
    expect([held('bricks'), stopped('bricks')]).toEqual([12, null]);
  });

  it('is not possible for anything else', () => {
    const { days, home, held, stopped } = place({ flint_tools: 5 }, { stone: 9, wood: 9 }, []);
    days(20);
    expect([held('stone'), held('flint_tools')]).toEqual([9, 0]);
    expect(stopped('flint_tools')).toEqual({ why: 'building' });
    expect(home.making).toHaveLength(1);
  });

  it('needs the technology too', () => {
    const { world, days, held, stopped } = place({ planks: 5 }, { wood: 40 }, []);
    const [people] = world.civilisations;
    if (people) people.technologies = [];
    days(20);
    expect([held('wood'), stopped('planks')]).toEqual([40, { why: 'technology' }]);
    people?.technologies.push('sawmills');
    days(6);
    expect(held('planks')).toBeGreaterThan(0);
  });
});

describe('when it stops', () => {
  it('names only what there is too little of', () => {
    const { days, stopped } = place({ bronze: 1 }, { copper_ore: 1.999, charcoal: 1 });
    days(1);
    const missing = [['copper_ore'], ['tin_ore']];
    expect(stopped('bronze')).toEqual({ why: 'materials', missing });
  });

  it('names all that will do when any of them would', () => {
    const { days, stopped } = place({ smoked_food: 1 }, { wood: 5 });
    days(1);
    expect(stopped('smoked_food')).toEqual({ why: 'materials', missing: [['fish', 'game']] });
  });

  it('goes on by itself when the materials come', () => {
    const { store, days, held, stopped } = place({ flint_tools: 1 }, { stone: 5 });
    days(5);
    expect(stopped('flint_tools')).toEqual({ why: 'materials', missing: [['wood']] });
    putIn(store, 'wood', fx(5));
    days(2);
    expect([held('flint_tools'), stopped('flint_tools')]).toEqual([1, null]);
  });

  it('also on a day when only some of the work could be done', () => {
    const { days, home, stopped } = place({ flint_tools: 5 }, { stone: 2, wood: 9 });
    days(1);
    // Two batches were begun and finished, and the fifth day of work was for nothing.
    expect(home.making[0]?.work).toBe(0);
    expect(stopped('flint_tools')).toEqual({ why: 'materials', missing: [['stone']] });
  });

  it('keeps the finished batch until the store has room', () => {
    const goods = { flint_tools: 49.5, stone: 9, wood: 9 };
    const { store, days, held, stopped } = place({ flint_tools: 5 }, goods);
    days(10);
    expect([held('flint_tools'), held('stone')]).toEqual([49.5, 8]);
    expect(stopped('flint_tools')).toEqual({ why: 'full' });
    const tools = store.goods.find(({ good }) => good === 'flint_tools');
    if (tools) tools.amount = fx(40);
    days(1);
    expect([held('flint_tools'), held('stone')]).toEqual([43, 5]);
  });
});

describe('a batch that has begun', () => {
  it('waits when its people do something else, and is finished when they come back', () => {
    const { days, home, held, employ } = place({ flint_tools: 1 }, { stone: 1, wood: 1 });
    days(1);
    employ({});
    days(10);
    expect(home.making).toEqual([{ recipe: 'flint_tools', work: fx(1), stopped: null }]);
    employ({ flint_tools: 1 });
    days(1);
    expect(held('flint_tools')).toBe(1);
    employ({});
    days(1);
    expect(home.making).toEqual([]);
  });

  it('is saved with the world, and is part of its fingerprint', () => {
    const { world, days } = place({ flint_tools: 1 }, { stone: 1, wood: 1 });
    days(1);
    const back = deserialize(serialize(world));
    expect(back).toEqual(world);
    expect(hashWorld(back)).toBe(hashWorld(world));
    for (const home of back.settlements) home.making = [];
    expect(hashWorld(back)).not.toBe(hashWorld(world));
  });
});

describe('materials', () => {
  it('are taken from what there is most of, and mixed when one is not enough', () => {
    const { days, held } = place({ smoked_food: 2 }, { fish: 3, game: 5, wood: 9 });
    days(1);
    expect([held('fish'), held('game')]).toEqual([3, 4]);
    const mixed = place({ smoked_food: 1 }, { fish: 0.4, game: 0.7, wood: 9 });
    mixed.days(2);
    expect([mixed.held('fish'), mixed.held('game'), mixed.held('smoked_food')]).toEqual([
      0.1, 0, 1,
    ]);
  });

  it('can be used another way when the first is not possible', () => {
    const { days, held } = place({ coins: 1 }, { gold: 1, bronze: 4 });
    days(3);
    expect([held('gold'), held('bronze'), held('coins')]).toEqual([0, 2, 2]);
  });

  it('go to the first good in the plan when two need the same', () => {
    const { days, held, stopped } = place({ charcoal: 1, flint_tools: 1 }, { wood: 3, stone: 3 });
    days(2);
    expect([held('charcoal'), held('flint_tools')]).toEqual([2, 0]);
    expect(stopped('flint_tools')).toEqual({ why: 'materials', missing: [['wood']] });
  });
});

describe('who does not craft', () => {
  it('a place without a store', () => {
    const { world, home, days } = place({ flint_tools: 5 }, { stone: 9, wood: 9 });
    home.store = null;
    const before = deserialize(serialize(world));
    days(5);
    expect(world).toEqual(before);
  });

  it('independent peoples, who know no technology yet', () => {
    const { home, days, stopped } = place({ flint_tools: 5 }, { stone: 9, wood: 9 });
    home.civ = null;
    days(5);
    expect(stopped('flint_tools')).toEqual({ why: 'technology' });
  });

  it('a recipe that does not exist is refused', () => {
    const { world, home } = place({});
    home.jobs = [{ kind: 'craft', recipe: 'mithril', workers: 1 }];
    expect(() => craft(world, data)).toThrow('mithril');
  });
});

/** How fast a place works after two years with one full hut, when nothing else is ever short. */
function rateWithOneHut(people: number): number {
  const goods = { stone: 200, wood: 200, berries: 200 };
  const { world, home, store, held } = place({}, goods, ['knappers_hut', 'storehouse']);
  livesByElders(world);
  const workers = Math.trunc((people * 60) / 100);
  home.plan = [
    { kind: 'craft', recipe: 'flint_tools', share: fx(5) },
    { kind: 'learn', share: fx(workers - 5) },
  ];
  for (let day = 0; day < 120; day++) {
    home.people = fx(people);
    store.goods = Object.entries({ ...goods, flint_tools: held('flint_tools') })
      .map(([good, amount]) => ({ good, amount: fx(amount) }))
      .filter(({ amount }) => amount > 0)
      .sort((a, b) => (a.good < b.good ? -1 : 1));
    for (let tick = 0; tick < TICKS_PER_DAY; tick++) step(world, data, [], WITHOUT_AI);
  }
  return toNumber(home.workRate);
}

it('one full hut keeps a place of 125 in flint tools, and one of 200 needs a second', () => {
  expect(rateWithOneHut(125)).toBe(1.25);
  expect(rateWithOneHut(200)).toBeLessThan(1.25);
});
