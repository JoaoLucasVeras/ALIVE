import type { Effect, GameData } from '@alive/data';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { describe, expect, it } from 'vitest';
import { fx } from './fx.ts';
import { knowledgeIn, knowledgeOf } from './knowledge.ts';

const data = loadGameData(gameData);
const stone = data.technologies.filter(({ era }) => era === 'stone');

/** What one technology with these effects does, and two that have the same. */
function effects(...list: Effect[]) {
  const [some] = data.technologies;
  if (!some) throw new Error('no technologies');
  const technologies = ['a', 'b'].map((id) => ({ ...some, id, effects: list }));
  return [['a'], ['a', 'b']].map((known) =>
    knowledgeOf(known, { technologies } as Pick<GameData, 'technologies'>),
  ) as [ReturnType<typeof knowledgeOf>, ReturnType<typeof knowledgeOf>];
}

describe('each type of effect', () => {
  const nothing = knowledgeOf([], data);

  it('yield: more of some resources, and technologies add up', () => {
    const [one, two] = effects({ type: 'yield', resources: ['game'], multiplier: fx(1.5) });
    expect([one.yields.get('game'), two.yields.get('game')]).toEqual([fx(1.5), fx(2.25)]);
    expect(one.yields.get('wood')).toBeUndefined();
  });

  it.each([
    [{ type: 'recipe', recipes: ['x'] }, 'recipes', ['x']],
    [{ type: 'building', buildings: ['x'] }, 'buildings', ['x']],
    [{ type: 'reveal', deposits: ['x'] }, 'deposits', ['x']],
    [{ type: 'land', resources: ['x'], temperatures: [] }, 'resources', ['x']],
    [{ type: 'land', resources: [], temperatures: ['cold'] }, 'temperatures', ['cold']],
    [{ type: 'environment', steadySoil: false, clears: ['forest'] }, 'clears', ['forest']],
  ] as const)('%j opens something new', (effect, part, there) => {
    expect([...nothing[part]]).toEqual([]);
    expect([...effects(effect as unknown as Effect)[1][part]]).toEqual(there);
  });

  it.each([
    [{ type: 'storage', foodRoomMultiplier: fx(1.5), spoilageMultiplier: fx(1) }, 'foodRoom', 1.5],
    [{ type: 'storage', foodRoomMultiplier: fx(1), spoilageMultiplier: fx(0.5) }, 'spoilage', 0.5],
    [{ type: 'learn', researchMultiplier: fx(1.5), teachingMultiplier: fx(1) }, 'research', 1.5],
    [{ type: 'learn', researchMultiplier: fx(1), teachingMultiplier: fx(1.5) }, 'teaching', 1.5],
    [{ type: 'fewer', multiplier: fx(0.5) }, 'inputs', 0.5],
    [{ type: 'move', multiplier: fx(1.5) }, 'roads', 1.5],
    [{ type: 'growth', multiplier: fx(1.5) }, 'growth', 1.5],
    [{ type: 'influence', multiplier: fx(1.5) }, 'influence', 1.5],
  ] as const)('%j changes a pace', (effect, part, once) => {
    const [one, two] = effects(effect as Effect);
    expect(nothing[part]).toBe(fx(1));
    expect([one[part], two[part]]).toEqual([fx(once), fx(once * once)]);
  });

  it('environment and victory say yes or no', () => {
    expect([nothing.steadySoil, nothing.victory]).toEqual([false, false]);
    const [all] = effects({ type: 'environment', steadySoil: true, clears: [] }, {
      type: 'victory',
    } as Effect);
    expect([all.steadySoil, all.victory]).toEqual([true, true]);
  });
});

describe('the Stone technologies', () => {
  it('are twelve, and each changes what a people can do', () => {
    expect(stone).toHaveLength(12);
    const nothing = knowledgeOf([], data);
    for (const { id, effects: own } of stone) {
      expect(own.length, id).toBeGreaterThan(0);
      expect(knowledgeOf([id], data), id).not.toEqual(nothing);
    }
  });

  it('do together what the table says, in whatever order they were learned', () => {
    const all = stone.map(({ id }) => id);
    const known = knowledgeOf(all, data);
    expect(knowledgeOf([...all].reverse(), data)).toEqual(known);
    expect(known.yields.get('berries')).toBe(fx(1.65));
    expect(known.yields.get('game')).toBe(fx(1.5));
    expect([known.foodRoom, known.spoilage, known.teaching]).toEqual([fx(1.5), fx(0.75), fx(1.5)]);
    expect([...known.resources].sort()).toEqual(['fish', 'grain']);
    expect([...known.buildings]).toEqual(['farm']);
    expect([...known.recipes].sort()).toEqual([
      ...['charcoal', 'flint_tools', 'hide_clothing', 'smoked_food'],
    ]);
  });

  it('mean nothing to an independent people', () => {
    expect(knowledgeIn({ civilisations: [] }, null, data)).toEqual(knowledgeOf([], data));
  });
});
