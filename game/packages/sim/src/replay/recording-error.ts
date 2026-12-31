import type { FileProblem } from '../save/signed-file.ts';
import { tellProblem } from '../save/signed-file.ts';

export type RecordingProblem = 'not a recording' | Exclude<FileProblem, 'wrong kind'>;

/** Why a recording was not played. The message is written for the player. */
export class RecordingError extends Error {
  readonly problem: RecordingProblem;
  /** The version that made the file, when the message names it. */
  readonly madeBy: string;

  constructor(problem: RecordingProblem, madeBy = '') {
    const words = { name: 'recording', use: 'play', used: 'played' };
    super(tellProblem(words, problem === 'not a recording' ? 'wrong kind' : problem, madeBy));
    this.name = 'RecordingError';
    this.problem = problem;
    this.madeBy = madeBy;
  }
}
