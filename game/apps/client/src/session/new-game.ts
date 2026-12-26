import type { LandShape, MapSize } from '@alive/mapgen';
import { PEOPLES, USUAL_MAP } from '@alive/mapgen';
import type { Goals, OpeningChoices, WorldSettings } from '@alive/sim';
import { GOAL_SIZES, USUAL_GOALS, WAYS_TO_WIN } from '@alive/sim';

export const MOODS = ['calm', 'normal', 'fierce'] as const;
/** How rivals behave. */
export type Mood = (typeof MOODS)[number];

/** Everything the player chooses on the two screens before a game. */
export interface NewGame {
  size: MapSize;
  shape: LandShape;
  rivals: number;
  mood: Mood;
  /** Whether places can change sides. */
  changeSides: boolean;
  /** The world number. The same number gives the same world. */
  world: number;
  goals: Goals;
}

/**
 * What this version of the game can play. The screens show everything else as "comes later", and it
 * cannot be picked. Which version opens what is in docs/BUILD_PLAN.md, "Building in versions".
 */
export interface OpenChoices {
  sizes: readonly MapSize[];
  shapes: readonly LandShape[];
  rivals: boolean;
  moods: boolean;
  changeSides: boolean;
  goals: boolean;
}
export const OPEN_NOW: OpenChoices = {
  sizes: ['small', 'medium', 'large'],
  shapes: ['continent'],
  rivals: false,
  moods: false,
  changeSides: false,
  goals: false,
};

/** The most rivals a world of this size takes, which is also its usual number. */
export const mostRivals = (size: MapSize): number => PEOPLES[size] - 1;

/** The usual settings, which a quick start uses, for the world with this number. */
export function usualGame(world: number): NewGame {
  const { size, shape } = USUAL_MAP;
  return {
    size,
    shape,
    rivals: mostRivals(size),
    mood: 'normal',
    changeSides: false,
    world,
    goals: USUAL_GOALS,
  };
}

/** Another size, with the usual number of rivals for it. */
export const withSize = (game: NewGame, size: MapSize): NewGame => ({
  ...game,
  size,
  rivals: mostRivals(size),
});

/**
 * What the world needs to know. What is not open yet does not reach it. `people` is what the player
 * chose in the opening story, if it was told.
 */
export function worldSettings(
  game: NewGame,
  open: OpenChoices,
  people?: OpeningChoices,
): WorldSettings {
  const { size, shape, rivals, world } = game;
  const settings = { seed: world, size, shape, civilisations: open.rivals ? rivals + 1 : 1 };
  return people ? { ...settings, openings: [people] } : settings;
}

/** A world number for somebody who did not choose one. It has six digits, so it is easy to share. */
export const randomWorld = (): number => 100_000 + Math.floor(Math.random() * 900_000);

/** The longest world number, in digits. */
export const WORLD_DIGITS = 9;

/** The world number that was typed, or undefined when it is none. */
export function readWorld(text: string): number | undefined {
  const number = Number(text.replace(/\D/g, '').slice(0, WORLD_DIGITS));
  return number > 0 ? number : undefined;
}

/**
 * The game that was chosen last time, for another world. `saved` comes from the browser's storage,
 * where an older version or anybody may have left something else. So whatever does not fit, or is not
 * open, goes back to the usual setting.
 */
export function gameFrom(saved: unknown, open: OpenChoices, world: number): NewGame {
  const usual = usualGame(world);
  const was = fieldsOf(saved);
  const size = oneOf(open.sizes, was.size) ?? usual.size;
  const most = mostRivals(size);
  const rivals = Number.isInteger(was.rivals) ? Number(was.rivals) : most;
  return {
    size,
    shape: oneOf(open.shapes, was.shape) ?? usual.shape,
    rivals: open.rivals ? Math.min(most, Math.max(1, rivals)) : most,
    mood: (open.moods && oneOf(MOODS, was.mood)) || usual.mood,
    changeSides: open.changeSides && was.changeSides === true,
    world,
    goals: open.goals ? goalsFrom(was.goals) : usual.goals,
  };
}

function goalsFrom(saved: unknown): Goals {
  const was = fieldsOf(saved);
  const wasOn = fieldsOf(was.on);
  const on = { ...USUAL_GOALS.on };
  for (const way of WAYS_TO_WIN) on[way] = wasOn[way] !== false;
  return {
    on: WAYS_TO_WIN.some((way) => on[way]) ? on : USUAL_GOALS.on,
    people: oneOf(GOAL_SIZES.people, was.people) ?? USUAL_GOALS.people,
    era: oneOf(GOAL_SIZES.era, was.era) ?? USUAL_GOALS.era,
    votes: oneOf(GOAL_SIZES.votes, was.votes) ?? USUAL_GOALS.votes,
    rivalsWin: was.rivalsWin !== false,
  };
}

const fieldsOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};

const oneOf = <T>(list: readonly T[], value: unknown): T | undefined =>
  list.find((one) => one === value);
