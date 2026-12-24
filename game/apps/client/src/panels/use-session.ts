import { useEffect, useState } from 'preact/hooks';
import { sameData } from '../session/same-data.ts';
import type { GameState, SessionView } from '../session/session-view.ts';

/**
 * The part of the game that a panel shows, kept up to date. The panel is drawn again only when that
 * part holds something else, however often the game changes. `pick` always picks the same part.
 */
export function useGame<Part>(session: SessionView, pick: (game: GameState) => Part): Part {
  const [part, setPart] = useState(() => pick(session.getState()));
  useEffect(() => {
    const read = (): void => {
      const now = pick(session.getState());
      setPart((before) => (sameData(before, now) ? before : now));
    };
    read();
    return session.subscribe(read);
  }, [session]);
  return part;
}
