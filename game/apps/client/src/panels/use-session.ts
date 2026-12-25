import { useEffect, useState } from 'preact/hooks';
import { sameData } from '../session/same-data.ts';
import type { GameState, SessionView } from '../session/session-view.ts';

/**
 * The part of the game that a panel shows, kept up to date. The panel is drawn again only when that
 * part holds something else, however often the game changes. `pick` always picks the same part,
 * unless `about` changes, such as the id of what is shown.
 */
export function useGame<Part>(
  session: SessionView,
  pick: (game: GameState) => Part,
  about?: number,
): Part {
  const [shown, setShown] = useState(() => ({ about, part: pick(session.getState()) }));
  // Never shows one thing under the name of another, not even for a moment.
  const part = shown.about === about ? shown.part : pick(session.getState());
  useEffect(() => {
    const read = (): void => {
      const now = pick(session.getState());
      setShown((before) =>
        before.about === about && sameData(before.part, now) ? before : { about, part: now },
      );
    };
    read();
    return session.subscribe(read);
  }, [session, about]);
  return part;
}
