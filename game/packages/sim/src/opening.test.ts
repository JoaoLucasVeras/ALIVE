import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { habitsOf } from './ai/index.ts';
import type { FocusArea, FocusLevel } from './guidance.ts';
import {
  FOCUS_AREAS,
  FOCUS_LEVELS,
  LIFE_AREAS,
  LIFE_CHOICES,
  startingGuidance,
} from './guidance.ts';
import { hashWorld } from './hash-world.ts';
import type { OpeningChoices } from './opening.ts';
import { applyOpening, checkOpening, MAX_NAME, tidyName } from './opening.ts';
import { step } from './step.ts';
import type { World, WorldSettings } from './world.ts';
import { createWorld } from './world.ts';

const data = loadGameData(gameData);
const newWorld = (openings?: WorldSettings['openings'], seed = 1): World =>
  createWorld({ seed, civilisations: 3, ...(openings && { openings }) }, data, testMap());
const usual = (({ focus, wayOfLife }) => ({ focus, wayOfLife }))(startingGuidance());
const guidanceOf = (world: World, id: number) => {
  const { focus, wayOfLife } = world.civilisations[id] ?? {};
  return { focus, wayOfLife };
};
/** Something that may have come from another computer. */
const sent = (value: unknown): OpeningChoices => value as OpeningChoices;

const MINE = {
  focus: {
    expansion: 'high',
    exploration: 'normal',
    trade: 'low',
    diplomacy: 'normal',
    technology: 'high',
    culture: 'low',
  },
  wayOfLife: { work: 2, food: 0, land: 0, learning: 2, newcomers: 1, neighbours: 0 },
} as const satisfies OpeningChoices;

/** Every way to set the six areas: 3 levels each, 729 in all. */
const everyFocus = FOCUS_AREAS.reduce<Partial<Record<FocusArea, FocusLevel>>[]>(
  (all, area) => all.flatMap((one) => FOCUS_LEVELS.map((level) => ({ ...one, [area]: level }))),
  [{}],
);

describe('the choices made before a game', () => {
  it('are part of the new world', () => {
    expect(guidanceOf(newWorld([MINE]), 0)).toEqual(MINE);
  });

  it('leave rivals at Normal, with the middle way of life', () => {
    const world = newWorld([MINE]);
    for (const id of [1, 2]) expect(guidanceOf(world, id)).toEqual(usual);
    expect(Object.values(usual.focus)).toEqual(Array(6).fill('normal'));
    expect(Object.values(usual.wayOfLife)).toEqual(Array(6).fill(1));
  });

  it('can be different for each people', () => {
    const world = newWorld([{}, MINE, { focus: { trade: 'high' } }]);
    expect(guidanceOf(world, 0)).toEqual(usual);
    expect(guidanceOf(world, 1)).toEqual(MINE);
    expect(guidanceOf(world, 2)).toEqual({ ...usual, focus: { ...usual.focus, trade: 'high' } });
  });

  it('may be left out, all or in part', () => {
    const skipped = hashWorld(newWorld());
    for (const openings of [[], [{}], [{ focus: {}, wayOfLife: {} }], [usual, usual, usual]]) {
      expect(hashWorld(newWorld(openings))).toBe(skipped);
    }
    const { focus, wayOfLife } = applyOpening({ wayOfLife: { food: 0 } });
    expect(focus).toEqual(usual.focus);
    expect(wayOfLife).toEqual({ ...usual.wayOfLife, food: 0 });
  });

  it('change nothing else in the world', () => {
    const [plain, chosen] = [newWorld(), newWorld([MINE])];
    const own = chosen.civilisations[0];
    if (own) Object.assign(own, applyOpening({}), { habits: habitsOf(usual.wayOfLife) });
    expect(chosen).toEqual(plain);
  });

  it('are copied, so the world and the choices never change each other', () => {
    const choices: OpeningChoices = { focus: { ...MINE.focus }, wayOfLife: MINE.wayOfLife };
    const world = newWorld([choices, choices]);
    const first = world.civilisations[0];
    if (first) first.focus.trade = 'high';
    choices.wayOfLife = { food: 2 };
    expect(guidanceOf(world, 1)).toEqual(MINE);
    expect(choices.focus?.trade).toBe('low');
  });

  it('stay as they are while time passes', () => {
    const world = newWorld([MINE]);
    for (let i = 0; i < 200; i++) step(world, data);
    expect(guidanceOf(world, 0)).toEqual(MINE);
  });
});

describe('the rules for those choices', () => {
  it('allow every choice in every area', () => {
    for (const area of FOCUS_AREAS)
      for (const level of FOCUS_LEVELS) {
        expect(checkOpening({ focus: { [area]: level } })).toBeUndefined();
        expect(applyOpening({ focus: { [area]: level } }).focus[area]).toBe(level);
      }
    for (const area of LIFE_AREAS)
      for (const choice of LIFE_CHOICES) {
        expect(checkOpening({ wayOfLife: { [area]: choice } })).toBeUndefined();
        expect(applyOpening({ wayOfLife: { [area]: choice } }).wayOfLife[area]).toBe(choice);
      }
  });

  it('allow at most two High priorities, in all 729 combinations', () => {
    let refused = 0;
    for (const focus of everyFocus) {
      const highs = Object.values(focus).filter((level) => level === 'high').length;
      const refusal = checkOpening({ focus });
      expect(refusal).toBe(highs > 2 ? 'two areas are already high' : undefined);
      if (refusal) refused++;
    }
    expect([everyFocus.length, refused]).toEqual([729, 233]);
  });

  it.each([
    ['an unknown level', { focus: { trade: 'highest' } }],
    ['a level that is a number', { focus: { trade: 2 } }],
    ['an empty level', { focus: { trade: null } }],
    ['an unknown priority', { focus: { war: 'high' } }],
    ['a fourth choice', { wayOfLife: { food: 3 } }],
    ['a choice below the first', { wayOfLife: { food: -1 } }],
    ['half a choice', { wayOfLife: { food: 0.5 } }],
    ['a choice written as text', { wayOfLife: { food: '1' } }],
    ['an unknown area of life', { wayOfLife: { religion: 1 } }],
    ['a name every object has', { focus: { toString: 'high' } }],
    ['a hidden name', JSON.parse('{"focus":{"__proto__":{"trade":"high"}}}')],
    ['something else to choose', { gold: 1000 }],
    ['a list for priorities', { focus: ['high'] }],
    ['no priorities at all', { focus: null }],
    ['nothing', null],
    ['text', 'high'],
  ])('refuse %s', (_, choices) => {
    expect(checkOpening(sent(choices))).toBe('unknown value');
    expect(() => newWorld([sent(choices)])).toThrow('people 0 are not allowed: unknown value');
  });

  it('stop a world with a third High, and say whose choices they are', () => {
    const three = { focus: { trade: 'high', culture: 'high', expansion: 'high' } } as const;
    expect(() => newWorld([{}, three])).toThrow(
      'The choices of people 1 are not allowed: two areas are already high',
    );
  });

  it('stop choices for more peoples than play', () => {
    expect(() => newWorld([{}, {}, {}, {}])).toThrow('Choices for 4 peoples, but only 3 play');
  });
});

describe('the name of a people', () => {
  const nameOf = (world: World, id = 0) => world.civilisations[id]?.name;

  it('is part of the new world, and rivals get none', () => {
    const world = newWorld([{ ...MINE, name: 'Stonemere' }]);
    expect([0, 1, 2].map((id) => nameOf(world, id))).toEqual(['Stonemere', '', '']);
    expect(guidanceOf(world, 0)).toEqual(MINE);
    expect(hashWorld(world)).not.toBe(hashWorld(newWorld([MINE])));
  });

  it('changes nothing else in the world', () => {
    const [plain, named] = [newWorld(), newWorld([{ name: 'Stonemere' }])];
    const own = named.civilisations[0];
    if (own) own.name = '';
    expect(named).toEqual(plain);
  });

  it.each(['A', 'x'.repeat(MAX_NAME), 'Åse & <Søn>', '山の民', 'People of the 2nd River', '🔥🌊'])(
    'may be %s',
    (name) => {
      expect(checkOpening({ name })).toBeUndefined();
      expect(nameOf(newWorld([{ name }]))).toBe(name);
    },
  );

  it.each([
    ['empty', ''],
    ['only a space', ' '],
    ['too long', 'x'.repeat(MAX_NAME + 1)],
    ['with a space at the end', 'Ashvale '],
    ['with two spaces', 'Ash  vale'],
    ['on two lines', 'Ash\nvale'],
    ['with a hidden control character', 'Ash\u0007vale'],
    ['with half a character', 'Ash\ud83d'],
    ['a number', 7],
    ['nothing', null],
  ])('is refused when it is %s', (_, name) => {
    expect(checkOpening(sent({ name }))).toBe('unknown value');
    expect(() => newWorld([sent({ name })])).toThrow('people 0 are not allowed');
  });

  it('is tidied from what was typed', () => {
    expect(tidyName('  The   River \t folk ')).toBe('The River folk');
    expect(tidyName(' \n ')).toBe('');
  });
});

describe('the same choices and seed give the same world', () => {
  it('the fingerprint never changes', () => {
    // Change this on purpose only, when a new world is meant to be different.
    expect(hashWorld(newWorld([MINE]))).toBe('ed0060941a510d1d');
    expect(hashWorld(newWorld([MINE]))).toBe(hashWorld(newWorld([MINE])));
  });

  it('in whatever order they are written', () => {
    const turned = {
      wayOfLife: Object.fromEntries(Object.entries(MINE.wayOfLife).reverse()),
      focus: Object.fromEntries(Object.entries(MINE.focus).reverse()),
    };
    expect(hashWorld(newWorld([turned]))).toBe(hashWorld(newWorld([MINE])));
  });

  it('also when the settings were saved as text', () => {
    const settings: WorldSettings = {
      seed: 5,
      civilisations: 2,
      size: 'small',
      openings: [MINE, { focus: { trade: 'high' } }],
    };
    const loaded = JSON.parse(JSON.stringify(settings)) as WorldSettings;
    expect(hashWorld(createWorld(loaded, data))).toBe(hashWorld(createWorld(settings, data)));
  });

  it('and any other choice, seed or people gives another world', () => {
    const openings: OpeningChoices[][] = [[], [{}, { focus: { trade: 'high' } }]];
    for (const area of FOCUS_AREAS)
      for (const level of ['low', 'high'] as const) openings.push([{ focus: { [area]: level } }]);
    for (const area of LIFE_AREAS)
      for (const choice of [0, 2] as const) openings.push([{ wayOfLife: { [area]: choice } }]);
    const worlds = [...openings.map((one) => newWorld(one)), newWorld([MINE]), newWorld([MINE], 2)];
    expect(new Set(worlds.map(hashWorld)).size).toBe(2 + 12 + 12 + 2);
  });

  it('on the same map, whatever is chosen', () => {
    const settings = { seed: 7, civilisations: 2, size: 'small' } as const;
    const plain = createWorld(settings, data);
    const chosen = createWorld({ ...settings, openings: [MINE] }, data);
    expect(chosen.regions).toEqual(plain.regions);
    expect(chosen.starts).toEqual(plain.starts);
    expect(chosen.rng).toEqual(plain.rng);
  });
});
