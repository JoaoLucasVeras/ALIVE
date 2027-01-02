import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import type { FocusArea, LifeArea, LifeChoice, World } from '@alive/sim';
import {
  applyCommands,
  FOCUS_AREAS,
  LIFE_AREAS,
  LIFE_CHOICES,
  startGame,
  step,
  TICKS_PER_DAY,
} from '@alive/sim';
import { beforeAll, describe, expect, it } from 'vitest';
import { FOLLOWED_FOCUS, FOLLOWED_LIFE } from './followed.ts';

const data = loadGameData(gameData);
/** A world where wood is scarce enough for the rule of the land to matter. */
const WORLD = { seed: 3, civilisations: 1, size: 'small' } as const;
/** While people look for the goods of their second technology, and when they are 25 and need wood. */
const BEFORE = [40, 165];
/** When a village has enough people for a new camp. */
const GROWN = 300;
const AFTER = 35;

function live(world: World, days: number): string[] {
  return Array.from({ length: days }, () => {
    for (let tick = 0; tick < TICKS_PER_DAY; tick++) step(world, data);
    return JSON.stringify(world.settlements.map(({ jobs, plan, sites }) => [jobs, plan, sites]));
  });
}

describe('what the panel says people act on', () => {
  let begun: { begin: World; usual: string[] }[];
  beforeAll(() => {
    begun = [...BEFORE, GROWN].map((days) => {
      const begin = startGame(WORLD, data);
      live(begin, days);
      return { begin, usual: live(structuredClone(begin), AFTER) };
    });
  }, 30_000);

  const changesWork = (command: Parameters<typeof applyCommands>[1][number]): boolean =>
    begun.some(({ begin, usual }) => {
      const world = structuredClone(begin);
      applyCommands(world, [command]);
      return live(world, AFTER).some((day, i) => day !== usual[i]);
    });
  const choose = (area: LifeArea, choice: LifeChoice) =>
    changesWork({ type: 'SetWayOfLife', civ: 0, area, choice });
  const set = (area: FocusArea) =>
    (['low', 'high'] as const).some((level) =>
      changesWork({ type: 'SetFocus', civ: 0, area, level }),
    );

  it.each(LIFE_AREAS)('marks %s right', (area) => {
    const works = LIFE_CHOICES.filter((choice) => choice !== 1).some((c) => choose(area, c));
    expect(works).toBe(FOLLOWED_LIFE.includes(area));
  });
  it.each(FOCUS_AREAS)('marks %s right', (area) => {
    expect(set(area)).toBe(FOLLOWED_FOCUS.includes(area));
  });
});
