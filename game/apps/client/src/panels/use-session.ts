import { useEffect, useState } from 'preact/hooks';
import type { GameState, SessionView } from '../session/session-view.ts';

/** The state of the game, kept up to date. */
export function useGame(session: SessionView): GameState {
  const [state, setState] = useState(session.getState());
  useEffect(() => {
    const read = (): void => setState(session.getState());
    read();
    return session.subscribe(read);
  }, [session]);
  return state;
}
