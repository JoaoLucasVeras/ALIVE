import { GAME_VERSION } from './game-version.ts';

export type SaveProblem =
  'not a save' | 'damaged' | 'older version' | 'newer version' | 'other build';

/** Why a file was not loaded. The message is written for the player. */
export class SaveError extends Error {
  readonly problem: SaveProblem;
  /** The version that made the file, when the message names it. */
  readonly madeBy: string;

  constructor(problem: SaveProblem, madeBy = '') {
    super(MESSAGES[problem](madeBy));
    this.name = 'SaveError';
    this.problem = problem;
    this.madeBy = madeBy;
  }
}

const MESSAGES: Record<SaveProblem, (madeBy: string) => string> = {
  'not a save': () => 'This file is not an ALIVE save, or its beginning is damaged.',
  damaged: () => 'This save is damaged, so it was not loaded.',
  'older version': (madeBy) =>
    `This save is from an older version of the game, ${madeBy}. This is version ${GAME_VERSION}, which cannot load it.`,
  'newer version': (madeBy) =>
    `This save is from a newer version of the game, ${madeBy}. This is version ${GAME_VERSION}, which cannot load it.`,
  'other build': (madeBy) =>
    `This save is from another build of version ${madeBy}, with other design numbers, so it cannot be loaded.`,
};
