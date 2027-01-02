import { describe, expect, it } from 'vitest';
import { smallGameData } from './fixture.ts';
import { fx } from './fx.ts';
import { loadGameData } from './load-game-data.ts';
import { GameDataError } from './reader.ts';

type Data = ReturnType<typeof smallGameData>;

/** Every problem the loader reports after `change` breaks the small data set. */
function problemsAfter(change: (data: Data) => void): readonly string[] {
  const data = smallGameData();
  change(data);
  try {
    loadGameData(data);
  } catch (error) {
    if (error instanceof GameDataError) return error.problems;
    throw error;
  }
  return [];
}

/** Row `index` of a list, which must exist. */
function at<Row>(rows: Row[], index: number): Row {
  const row = rows[index];
  if (row === undefined) throw new Error(`the small data set has no row ${index}`);
  return row;
}
const input = (data: Data) => at(at(at(data.recipes, 1).ways, 0).inputs, 0);

describe('loading valid data', () => {
  it('accepts the small data set', () => {
    expect(problemsAfter(() => undefined)).toEqual([]);
  });

  it('turns amounts into fixed point and leaves counts alone', () => {
    const data = loadGameData(smallGameData());
    expect(data.resources[0]?.perWorkerPerDay).toBe(fx(1.2));
    expect(data.deposits[0]?.regrowsPercentPerDay).toBe(500);
    expect(data.recipes[1]?.ways[0]?.inputs[0]?.qty).toBe(2000);
    expect(data.defaults.time.daysPerYear).toBe(60);
    expect(data.buildings[0]?.workers).toBe(1);
  });

  it('does not change what it was given', () => {
    const data = smallGameData();
    loadGameData(data);
    expect(data).toEqual(smallGameData());
  });
});

/** [what is wrong, how to break the data, the message it must give] */
const BROKEN: [string, (data: Data) => void, string][] = [
  [
    'a technology that is offered before it does anything',
    (d) => Object.assign(at(d.technologies, 0), { offered: true, effects: [] }),
    'technologies[bronze_working] is offered, but has no effects',
  ],
  [
    'an effect that is not one of its types',
    (d) => Object.assign(at(d.technologies, 1), { effects: [{ type: 'growth', multiplier: 1.5 }] }),
    'technologies[knapping].effects are growth, not its effect types',
  ],
  [
    'an effect that unlocks something else than the tables say',
    (d) => Object.assign(at(d.technologies, 1), { effects: [{ type: 'recipe', recipes: [] }] }),
    'technologies[knapping] unlocks nothing as recipe, but the tables say flint',
  ],
  [
    'a recipe that uses a good that does not exist',
    (d) => (input(d).goods = ['mithril']),
    'recipes[flint].ways[0].inputs[0].goods[0] names a good that does not exist: "mithril"',
  ],
  [
    'a recipe made in a building that does not exist',
    (d) => (at(d.recipes, 1).building = 'forge'),
    'recipes[flint].building names a building that does not exist: "forge"',
  ],
  [
    'a building that lists a recipe that does not exist',
    (d) => at(d.buildings, 0).recipes.push('soup'),
    'buildings[hut].recipes[1] names a recipe that does not exist: "soup"',
  ],
  [
    'a technology that requires one that does not exist',
    (d) => at(d.technologies, 0).requires.push('magic'),
    'technologies[bronze_working].requires[1] names a technology that does not exist: "magic"',
  ],
  [
    'a technology in an era that does not exist',
    (d) => (at(d.technologies, 1).era = 'ice'),
    'technologies[knapping].era names an era that does not exist: "ice"',
  ],
  [
    'an effect type that does not exist',
    (d) => (at(d.technologies, 1).effectTypes = ['luck']),
    'technologies[knapping].effectTypes[0] names an effect type that does not exist: "luck"',
  ],
  [
    'a deposit of something that is made, not gathered',
    (d) => (at(d.deposits, 0).resources = ['flint']),
    'deposits[forest].resources[0] names a resource that does not exist: "flint"',
  ],
  [
    'something that comes with what does not exist',
    (d) => (at(d.resources, 1).comesWith = 'mithril'),
    'resources[stone].comesWith names a resource that does not exist: "mithril"',
  ],
  [
    'something that comes with itself',
    (d) => (at(d.resources, 1).comesWith = 'stone'),
    'resources[stone] comes with itself',
  ],
  [
    'something that comes along, in an amount that is not decided',
    (d) => {
      at(d.resources, 1).comesWith = 'wood';
      at(d.resources, 2).perWorkerPerDay = null;
    },
    'resources[stone] comes with "wood", but one of them has no yield',
  ],
  [
    'technologies that wait for each other',
    (d) => {
      at(d.technologies, 0).era = 'stone';
      at(d.technologies, 0).signature = false;
      at(d.technologies, 1).requires.push('bronze_working');
    },
    'technologies require each other in a circle: bronze_working → knapping → bronze_working',
  ],
  [
    'a technology that requires one from a later era',
    (d) => at(d.technologies, 1).requires.push('bronze_working'),
    'technologies[knapping] requires bronze_working, from a later era',
  ],
  [
    'an era without a signature technology',
    (d) => (at(d.technologies, 0).signature = false),
    'eras[bronze] must have one signature technology, not 0',
  ],
  [
    'a signature technology in the first era',
    (d) => (at(d.technologies, 1).signature = true),
    'eras[stone] must have no signature technology, not 1 (knapping)',
  ],
  [
    'an era that names the wrong signature technology',
    (d) => (at(d.eras, 1).signature = 'knapping'),
    'eras[bronze].signature is "knapping", but its technologies say otherwise',
  ],
  [
    'an amount of zero',
    (d) => (input(d).qty = 0),
    'recipes[flint].ways[0].inputs[0].qty must be more than 0',
  ],
  [
    'an amount below zero',
    (d) => (input(d).qty = -2),
    'recipes[flint].ways[0].inputs[0].qty is not a number of 0 or more: -2',
  ],
  [
    'an amount written as text',
    (d) => Object.assign(input(d), { qty: '2' }),
    'recipes[flint].ways[0].inputs[0].qty is not a number of 0 or more: "2"',
  ],
  [
    'an amount too fine for fixed point',
    (d) => (at(d.resources, 0).perWorkerPerDay = 0.0005),
    'resources[berries].perWorkerPerDay has more than three decimals or is too large: 0.0005',
  ],
  [
    'a resource on ground that does not exist',
    (d) => (at(at(d.resources, 0).places, 0).ground = ['swamp']),
    'resources[berries].places[0].ground[0] is "swamp", not one of: plains, forest, hills, mountain, desert, wetland, tundra, lake, sea',
  ],
  [
    'a resource in more regions than there are',
    (d) => (at(at(d.resources, 0).places, 0).percent = 101),
    'resources[berries] lies in more than 100% of a place',
  ],
  [
    'half a day in a year',
    (d) => (d.defaults.time.daysPerYear = 60.5),
    'defaults.time.daysPerYear is not a whole number of 0 or more: 60.5',
  ],
  [
    'a missing number',
    (d) => Reflect.deleteProperty(d.defaults.people, 'foodPerDay'),
    'defaults.people.foodPerDay is not a number of 0 or more: undefined',
  ],
  ['a missing table', (d) => Reflect.deleteProperty(d, 'goods'), 'goods is not a list'],
  [
    'an unknown food group',
    (d) => (at(d.resources, 0).food = 'sweets'),
    'resources[berries].food is "sweets", not one of: staple, protein, extras',
  ],
  ['the same id twice', (d) => d.goods.push(at(d.goods, 1)), 'goods has the id "flint" twice'],
  [
    'rows out of order',
    (d) => void d.resources.reverse(),
    'resources is not sorted by id at "stone"',
  ],
  [
    'an id that is both a resource and a good',
    (d) => (at(d.goods, 1).id = 'wood'),
    '"wood" is both a resource and a good',
  ],
  [
    'a good that nothing makes',
    (d) => (at(d.recipes, 1).makes = 'bronze'),
    'goods[flint] must have 1 recipe, not 0',
  ],
  [
    'a recipe that needs what it makes',
    (d) => (input(d).goods = ['flint']),
    'recipes[flint] needs the good it makes',
  ],
  [
    'a building that does not know its recipe',
    (d) => (at(d.buildings, 0).recipes = []),
    'recipes[flint] is made in hut, which does not list it',
  ],
  [
    'a deposit with its sizes swapped',
    (d) => (at(d.deposits, 0).size = { min: 9, max: 3 }),
    'deposits[forest].size has min above max',
  ],
  [
    'a deposit shown by a technology nobody can learn',
    (d) => (at(d.deposits, 0).revealedBy = 'dowsing'),
    'deposits[forest].revealedBy names a technology that does not exist: "dowsing"',
  ],
  [
    'a resource in two kinds of deposit',
    (d) => d.deposits.push({ ...at(d.deposits, 0), id: 'grove' }),
    '"wood" is in two kinds of deposit',
  ],
];

describe('refusing broken data', () => {
  it.each(BROKEN)('%s', (_what, change, message) => {
    expect(problemsAfter(change)).toContain(message);
  });

  it('finds every problem in one run', () => {
    const problems = problemsAfter((d) => {
      input(d).goods = ['mithril'];
      at(d.buildings, 0).days = 0;
    });
    expect(problems).toHaveLength(2);
  });

  it('refuses a file from another version without a flood of messages', () => {
    const problems = problemsAfter((d) => (d.schemaVersion = 3));
    expect(problems).toEqual(['schemaVersion is 3, but this game reads 11']);
  });

  it.each([null, undefined, 7, 'text', [], {}])('refuses %j instead of a file', (value) => {
    expect(() => loadGameData(value)).toThrow(GameDataError);
  });
});
