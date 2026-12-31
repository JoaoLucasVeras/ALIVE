import { describe, expect, it } from 'vitest';
import json from '../game_data.json' with { type: 'json' };
import { fx } from './fx.ts';
import { everythingReachable } from './everything-reachable.ts';
import { loadGameData } from './load-game-data.ts';

const data = loadGameData(json);
const recipe = (id: string) => data.recipes.find((row) => row.id === id);

describe('the real design data', () => {
  it('holds everything in TECH_TREE.md', () => {
    const { eras, resources, goods, recipes, technologies } = data;
    const counts = [eras, resources, goods, recipes, technologies].map((table) => table.length);
    expect(counts).toEqual([7, 34, 56, 56, 76]);
  });

  it('reads "copper ore x2, tin ore, charcoal"', () => {
    const inputs = [
      { goods: ['copper_ore'], qty: fx(2), wears: false },
      { goods: ['tin_ore'], qty: fx(1), wears: false },
      { goods: ['charcoal'], qty: fx(1), wears: false },
    ];
    expect(recipe('bronze')?.ways).toEqual([{ technology: null, inputs }]);
  });

  it('reads "gold, or bronze x2" as two ways', () => {
    expect(recipe('coins')?.ways.map((way) => way.inputs)).toEqual([
      [{ goods: ['gold'], qty: fx(1), wears: false }],
      [{ goods: ['bronze'], qty: fx(2), wears: false }],
    ]);
  });

  it('reads "cotton or wool x2, machines (wear)"', () => {
    expect(recipe('textiles')?.ways[0]?.inputs).toEqual([
      { goods: ['cotton', 'wool'], qty: fx(2), wears: false },
      { goods: ['machines'], qty: fx(1), wears: true },
    ]);
  });

  it('reads "coal or oil, or none with renewables"', () => {
    expect(recipe('electricity')?.ways).toEqual([
      { technology: null, inputs: [{ goods: ['coal', 'oil'], qty: fx(1), wears: false }] },
      { technology: 'renewable_power', inputs: [] },
    ]);
  });

  it('says what farms, pastures, plantations and coal mines cost', () => {
    const rows = ['farm', 'pasture', 'plantation', 'coal_mine'].map((id) => {
      const { technology, costs, days, workers } =
        data.buildings.find((row) => row.id === id) ?? {};
      const paid = costs?.flatMap(({ materials }) =>
        materials.map(({ goods, qty }) => `${qty / 1000} ${goods.join(' or ')}`),
      );
      return [technology, paid?.join(', '), days, workers];
    });
    expect(rows).toEqual([
      ['agriculture', '20 wood', fx(5), 1],
      ['animal_domestication', '30 wood', fx(8), 1],
      ['plantations', '30 planks', fx(12), 1],
      ['coal_mining', '30 planks, 30 cut_stone', fx(12), 2],
    ]);
    expect(data.defaults.construction).toEqual({ buildersPerBuilding: 5 });
  });

  it('lets four goods be made by hand, four times slower', () => {
    const byHand = data.recipes.filter((row) => row.byHand).map(({ id }) => id);
    expect(byHand).toEqual(['bricks', 'cut_stone', 'iron', 'planks']);
    expect(data.defaults.crafting.byHandTimeMultiplier).toBe(fx(4));
  });

  // Items 22 and 105 of the checklist: the Industrial and Modern eras still block themselves.
  it('lets a people alone research and build everything up to the Renaissance', () => {
    const early = new Set(['stone', 'bronze', 'iron', 'medieval', 'renaissance']);
    const { known, built } = everythingReachable(data);
    const technologies = data.technologies.filter(({ era }) => early.has(era));
    const buildings = data.buildings.filter(({ era }) => early.has(era));
    expect(technologies.filter(({ id }) => !known.has(id)).map(({ id }) => id)).toEqual([]);
    expect(buildings.filter(({ id }) => !built.has(id)).map(({ id }) => id)).toEqual([]);
  });

  it('puts every resource somewhere, except what people make', () => {
    const nowhere = data.resources.filter(({ places }) => places.length === 0);
    expect(nowhere.map(({ id }) => id)).toEqual(['grain', 'hides', 'meat', 'milk', 'wool']);
    const tin = data.resources.find(({ id }) => id === 'tin_ore');
    expect(tin?.places).toMatchObject([{ percent: fx(12), ground: ['mountain'], apart: 3 }]);
  });

  it('says how much a region holds, and which technology shows what is hidden', () => {
    const rows = data.deposits.map(({ id, size, regrowsPercentPerDay, revealedBy }) => [
      ...[id, size.min / 1000, size.max / 1000, regrowsPercentPerDay / 1000, revealedBy],
    ]);
    expect(rows).toEqual([
      ['coal_seam', 3000, 3000, 0, 'geology'],
      ['fishing_grounds', 400, 400, 1.5, null],
      ['forest', 1000, 1000, 0.5, null],
      ['game', 400, 400, 1, null],
      ['oil_field', 3000, 3000, 0, 'oil_drilling'],
      ['ore_vein', 600, 1500, 0, 'prospecting'],
      ['quarry', 2000, 2000, 0, null],
      ['tin_vein', 600, 600, 0, 'prospecting'],
    ]);
  });

  it('says how far a people sees', () => {
    expect(data.defaults.sight).toEqual({ ownedRegion: 1, settlement: 2, scout: 2 });
  });

  // Not a goal: when the design decides one of these, take it off the list.
  it('still leaves these numbers undecided', () => {
    const ids = (rows: { id: string }[]) => rows.map(({ id }) => id);
    expect(ids(data.eras.filter((era) => era.batchDays === null))).toEqual([
      'industrial',
      'modern',
    ]);
    // The six resources of the nation paths: how they are gathered is not designed yet.
    expect(ids(data.resources.filter((row) => row.perWorkerPerDay === null))).toEqual([
      'amber',
      'herbs',
      'horses',
      'marble',
      'silk',
      'spices',
    ]);
    const foods = [...data.resources, ...data.goods].filter((row) => row.food !== null);
    expect(ids(foods.filter((food) => food.spoilsPercentPerDay === null))).toEqual([
      'coffee',
      'potatoes_and_maize',
      'sugar',
    ]);
  });
});
