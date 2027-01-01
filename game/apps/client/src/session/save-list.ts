import type { GameState } from './session-view.ts';

/** What the list tells of a save without opening its file. */
export interface SaveInfo {
  id: number;
  /** Which game it is from. Every save of a game has the same one. */
  game: string;
  /**
   * Which course of that game. Somebody who goes back to an older save begins a new one, so what
   * they left there is not written over.
   */
  course: string;
  /** The player's own name for it. An automatic save has none. */
  name?: string;
  /** Saved because the player left the page or the game. */
  leaving?: boolean;
  people: string;
  date: GameState['date'];
  /** How many people there were. */
  count: number;
  tick: number;
  /** When it was saved, in milliseconds since 1970. */
  at: number;
  /** In bytes. */
  size: number;
  /** The version of the game that made it. */
  version: string;
}
export type NewSave = Omit<SaveInfo, 'id'>;

/** How often a game saves by itself, in milliseconds of play. */
export const SAVE_EVERY = 5 * 60_000;
/** How many automatic saves of each game stay. */
export const AUTOMATIC_KEPT = 3;

/** Newest first. Of two from the same moment, the one that came later is newer. */
export const newestFirst = (a: SaveInfo, b: SaveInfo): number => b.at - a.at || b.id - a.id;

/**
 * The saves that go when this one comes: the automatic ones beyond the last three of its game. One
 * from leaving also takes the place of the automatic save before it, when that is younger than the
 * time between two. So leaving a few times does not push out the older ones.
 */
export function replacedBy(save: NewSave, list: readonly SaveInfo[]): number[] {
  if (save.name !== undefined) return [];
  const before = list
    .filter(({ game, name }) => game === save.game && name === undefined)
    .sort(newestFirst);
  const [last] = before;
  const replaces =
    save.leaving && last?.course === save.course && save.at - last.at < SAVE_EVERY ? 1 : 0;
  const rest = before.slice(replaces);
  return [...before.slice(0, replaces), ...rest.slice(AUTOMATIC_KEPT - 1)].map(({ id }) => id);
}
