import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { LAND_REGIONS, LAND_SHAPES, MAP_SIZES } from '@alive/mapgen';
import { createWorld, GOAL_SIZES, startingGuidance, turnWay, USUAL_GOALS } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { lastGame, rememberGame } from './last-game.ts';
import type { NewGame, OpenChoices } from './new-game.ts';
import {
  gameFrom,
  mostRivals,
  OPEN_NOW,
  randomWorld,
  readWorld,
  usualGame,
  WORLD_DIGITS,
  withSize,
  worldSettings,
} from './new-game.ts';

const data = loadGameData(gameData);
/** As it will be once everything can be played. */
const ALL_OPEN: OpenChoices = {
  sizes: MAP_SIZES,
  shapes: LAND_SHAPES,
  rivals: true,
  moods: true,
  changeSides: true,
  goals: true,
};
const OWN: NewGame = {
  size: 'huge',
  shape: 'islands',
  rivals: 9,
  mood: 'fierce',
  changeSides: true,
  world: 7,
  goals: { ...turnWay(USUAL_GOALS, 'conquest'), people: 300, era: 'modern', rivalsWin: false },
};

describe('a new game', () => {
  it('usually is a medium world of one continent with 4 rivals and all ways to win', () => {
    expect(usualGame(5)).toEqual({
      size: 'medium',
      shape: 'continent',
      rivals: 4,
      mood: 'normal',
      changeSides: false,
      world: 5,
      goals: USUAL_GOALS,
    });
  });

  it('sets the usual number of rivals with the size', () => {
    const sizes = ['small', 'medium', 'large', 'huge'] as const;
    expect(sizes.map((size) => withSize(OWN, size).rivals)).toEqual([2, 4, 6, 15]);
  });

  it('gives every open size, land and number to a world that can be made', () => {
    for (const size of OPEN_NOW.sizes) {
      for (const shape of OPEN_NOW.shapes) {
        const game = { ...usualGame(482913), size, shape };
        const settings = worldSettings(game, OPEN_NOW);
        expect(settings).toEqual({ seed: 482913, size, shape, civilisations: 1 });
        const world = createWorld(settings, data);
        const land = world.regions.filter(({ mix }) => !isWater(mix[0]?.terrain));
        expect(land).toHaveLength(LAND_REGIONS[size]);
        expect(world.seed).toBe(482913);
      }
    }
  });

  it('lets rivals into the world only once they are open', () => {
    expect(worldSettings(OWN, OPEN_NOW).civilisations).toBe(1);
    expect(worldSettings(OWN, ALL_OPEN).civilisations).toBe(10);
  });

  it('picks world numbers that can be typed again', () => {
    for (let i = 0; i < 200; i++) {
      const world = randomWorld();
      expect(String(world)).toMatch(/^\d{6}$/);
      expect(readWorld(String(world))).toBe(world);
    }
  });

  it('reads a typed world number, whatever is around it', () => {
    expect(readWorld(' 482 913 ')).toBe(482913);
    expect(readWorld('0007')).toBe(7);
    expect(readWorld('1234567890123')).toBe(123456789);
    expect(String(readWorld('9'.repeat(WORLD_DIGITS)))).toHaveLength(WORLD_DIGITS);
    for (const none of ['', '0', '000', 'abc']) expect(readWorld(none)).toBeUndefined();
  });
});

describe('the last choices', () => {
  const store = (kept: Record<string, string> = {}) => ({
    getItem: (key: string) => kept[key] ?? null,
    setItem: (key: string, text: string) => void (kept[key] = text),
  });

  it('come back as they were, for another world', () => {
    const here = store();
    rememberGame(OWN, here);
    expect(gameFrom(lastGame(here), ALL_OPEN, 99)).toEqual({ ...OWN, world: 99 });
  });

  it('go back to the usual setting where they are not open', () => {
    expect(gameFrom(OWN, OPEN_NOW, 1)).toEqual(usualGame(1));
    expect(gameFrom({ ...OWN, size: 'large' }, OPEN_NOW, 1)).toEqual(
      withSize(usualGame(1), 'large'),
    );
  });

  it('are the usual ones when nothing useful was kept', () => {
    const nonsense = [undefined, null, 7, 'medium', [], {}, { size: 'tiny', rivals: 'many' }];
    for (const kept of [...nonsense, { goals: { people: 7, on: 3 } }, { rivals: Number.NaN }]) {
      expect(gameFrom(kept, ALL_OPEN, 1)).toEqual(usualGame(1));
    }
    expect(gameFrom({ rivals: 99 }, ALL_OPEN, 1).rivals).toBe(mostRivals('medium'));
    expect(gameFrom({ rivals: -3 }, ALL_OPEN, 1).rivals).toBe(1);
  });

  it('always leave a way to win on', () => {
    const on = { prosperity: false, knowledge: false, influence: false, conquest: false };
    expect(gameFrom({ goals: { on } }, ALL_OPEN, 1).goals.on).toEqual(USUAL_GOALS.on);
    expect(GOAL_SIZES.people).toContain(gameFrom({ goals: { on } }, ALL_OPEN, 1).goals.people);
  });

  it('do no harm when the browser keeps nothing', () => {
    const refuse = (): never => {
      throw new Error('blocked');
    };
    const blocked = { getItem: refuse, setItem: refuse };
    expect(lastGame(blocked)).toBeUndefined();
    expect(() => rememberGame(OWN, blocked)).not.toThrow();
    expect(lastGame(store({ 'alive.new-game': '{broken' }))).toBeUndefined();
  });
});

function isWater(terrain: string | undefined): boolean {
  return terrain === 'sea' || terrain === 'lake';
}

it('gives what was chosen in the story to the player only', () => {
  const { focus, wayOfLife } = startingGuidance();
  const people = { name: 'Fenwatch', focus: { ...focus, culture: 'high' as const }, wayOfLife };
  const settings = worldSettings({ ...OWN, size: 'small', rivals: 2 }, ALL_OPEN, people);
  const { civilisations } = createWorld(settings, data);
  expect(civilisations.map(({ name }) => name)).toEqual(['Fenwatch', '', '']);
  expect(civilisations.map((civ) => civ.focus.culture)).toEqual(['high', 'normal', 'normal']);
  expect(worldSettings(OWN, OPEN_NOW).openings).toBeUndefined();
});
