import type { NewGame } from './new-game.ts';

/** Where the browser keeps the choices of the last game. Only on this computer. */
const PLACE = 'alive.new-game';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** What was chosen last time, as it was left there. Undefined when there is nothing to read. */
export function lastGame(store = browserStore()): unknown {
  try {
    return JSON.parse(store?.getItem(PLACE) ?? 'null') ?? undefined;
  } catch {
    return undefined;
  }
}

/** Keeps the choices for next time, without the world number. A browser may refuse, and then they are lost. */
export function rememberGame(game: NewGame, store = browserStore()): void {
  const { size, shape, rivals, mood, changeSides, goals } = game;
  const choices = { size, shape, rivals, mood, changeSides, goals };
  try {
    store?.setItem(PLACE, JSON.stringify(choices));
  } catch {
    // Storage is full or turned off. The game does not need it.
  }
}

/** Even asking for it fails where a browser blocks storage. */
function browserStore(): Store | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}
