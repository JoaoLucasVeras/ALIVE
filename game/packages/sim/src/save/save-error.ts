import type { FileProblem } from './signed-file.ts';
import { tellProblem } from './signed-file.ts';

export type SaveProblem = 'not a save' | Exclude<FileProblem, 'wrong kind'>;

/** Why a file was not loaded. The message is written for the player. */
export class SaveError extends Error {
  readonly problem: SaveProblem;
  /** The version that made the file, when the message names it. */
  readonly madeBy: string;

  constructor(problem: SaveProblem, madeBy = '') {
    const words = { name: 'save', use: 'load', used: 'loaded' };
    super(tellProblem(words, problem === 'not a save' ? 'wrong kind' : problem, madeBy));
    this.name = 'SaveError';
    this.problem = problem;
    this.madeBy = madeBy;
  }
}
