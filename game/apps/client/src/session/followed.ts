import type { FocusArea, LifeArea } from '@alive/sim';

/**
 * The guidance that people act on already. The panel marks the rest "Counts later". A step that makes
 * an area count adds it here, and `followed.test.ts` checks the list against the simulation.
 */
export const FOLLOWED_FOCUS: readonly FocusArea[] = ['expansion', 'exploration', 'technology'];
export const FOLLOWED_LIFE: readonly LifeArea[] = ['work', 'food', 'land', 'learning'];
