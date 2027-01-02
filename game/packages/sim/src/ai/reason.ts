import type { Fx } from '../fx.ts';

/** What people want: the basics, and to learn. Later steps add expansion, trade and the others. */
export const GOALS = ['food', 'farms', 'homes', 'tools', 'storage', 'road', 'learning'] as const;
export type GoalName = (typeof GOALS)[number];

/**
 * Why a place does what it does today, as data and not as a sentence, so that an advisor can never
 * tell something that did not happen (docs/AI_DESIGN.md, section 7).
 */
export interface Reason {
  /** `meals` is the food people eat every day, and `daily work` what is left to do after all goals. */
  goal: 'meals' | GoalName | 'daily work';
  /**
   * `priority` only when it would have gone differently with that area at Normal. `growing` is food that
   * is all a place still needs to become larger.
   */
  cause: 'danger' | 'priority' | 'growing' | 'way of life' | 'need';
  /** How much it is needed, from 0 to 1. */
  need: Fx;
  /** What it was compared by. 0 for what is done in any case. */
  score: Fx;
  /** How many people work for it. 0 when it has to wait for what matters more. */
  workers: number;
  /** For food and tools: how many days they last. */
  days: Fx | null;
  /** What is being built for it. */
  building: string | null;
  /** The materials that are still missing, sorted. */
  waitsFor: string[];
}
