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
    expect(counts).toEqual([7, 28, 56, 56, 76]);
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

  // Not a goal: when the design decides one of these, take it off the list.
  it('still leaves these numbers undecided', () => {
    const ids = (rows: { id: string }[]) => rows.map(({ id }) => id);
    expect(ids(data.eras.filter((era) => era.batchDays === null))).toEqual([
      'industrial',
      'modern',
    ]);
    expect(ids(data.deposits.filter((deposit) => deposit.size === null))).toEqual([
      'fishing_grounds',
      'forest',
      'game',
    ]);
    const foods = [...data.resources, ...data.goods].filter((row) => row.food !== null);
    expect(ids(foods.filter((food) => food.spoilsPercentPerDay === null))).toEqual([
      'coffee',
      'potatoes_and_maize',
      'sugar',
    ]);
  });
});
