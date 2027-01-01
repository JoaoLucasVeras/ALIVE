// The saves of the mockup. The days are real: world 7 and world 482913 as the game's own rules play them (days.ts). When they were saved is made up.
import days from './days.json' with { type: 'json' };
import type { GameState } from '../../../../game/apps/client/src/session/session-view.ts';

export type DayName = keyof typeof days;
export const stateOf = (day: DayName): GameState => days[day].state as unknown as GameState;

export interface Save {
  id: number;
  /** Saves of one game stand together, whichever day they are from. */
  game: string;
  /** The player's own name for it. An automatic save has none. */
  name?: string;
  day: DayName;
  /** When it was saved, in the player's own time. */
  at: string;
  size: string;
  /** Why it cannot be loaded, in the words of `SaveError`. */
  problem?: string;
}
const size = (day: DayName): string => `${days[day].saveKB} KB`;
const save = (id: number, game: string, day: DayName, at: string, more: Partial<Save> = {}): Save => ({ id, game, day, at, size: size(day), ...more });

/** Newest first, as the list shows them. */
export const SAVES: readonly Save[] = [
  save(8, 'Ashvale', 'ash450', 'Today 14:04'),
  save(7, 'Ashvale', 'ash300', 'Today 13:59'),
  save(6, 'Ashvale', 'ash290', 'Today 13:58', { name: 'The fifth winter' }),
  save(5, 'Ashvale', 'ash150', 'Yesterday 21:40'),
  save(4, 'Ashvale', 'ash133', 'Yesterday 21:39', { name: 'Year 3, Spring' }),
  save(3, 'Fenwatch', 'fen200', '30 December 20:15'),
];
/** Two that cannot be loaded, among the others. */
export const BROKEN: readonly Save[] = [
  save(2, 'Fenwatch', 'fen200', '29 December 19:02', { name: 'The lake', problem: 'This save is damaged, so it was not loaded.' }),
  save(1, 'Fenwatch', 'fen200', '28 December 18:30', { name: 'First try', problem: 'This save is from an older version of the game, 0.3.0. This is version 0.4.0, which cannot load it.' }),
];
export const dayText = ({ date, settlements }: GameState): string => `Year ${date.year} · ${date.season} ${date.day} · ${settlements.reduce((sum, { people }) => sum + people, 0)} people`;
