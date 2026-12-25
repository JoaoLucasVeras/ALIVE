import type { SessionView } from '../session/session-view.ts';
import { useGame } from './use-session.ts';

/** Says that the game broke, so that nobody waits in front of one that stands still for good. */
export function StoppedCard({ session }: { session: SessionView }) {
  const stopped = useGame(session, (game) => game.stopped);
  if (stopped === undefined) return null;
  return (
    <div class="panel decision" role="alertdialog" aria-label="The game has stopped">
      <div class="kicker">Something went wrong</div>
      <b>The game has stopped</b>
      <div class="note">It cannot go on from here. Please tell Lucas what it says: {stopped}</div>
      <div class="acts">
        <button class="btn main" onClick={() => location.reload()}>
          Start a new game
        </button>
      </div>
    </div>
  );
}
