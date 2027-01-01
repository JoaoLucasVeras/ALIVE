import { useState } from 'preact/hooks';
import type { GameKeeper } from '../session/game-keeper.ts';
import { messageOf } from '../session/game-keeper.ts';
import type { SessionView } from '../session/session-view.ts';
import { downloadRecording } from './saves-screen.tsx';
import { useGame } from './use-session.ts';

interface Props {
  session: SessionView;
  /** Both are left out for a game that cannot be saved. */
  keeper?: GameKeeper | undefined;
  onSaves?: (() => void) | undefined;
}

/** Says that the game broke, so that nobody waits in front of one that stands still for good. */
export function StoppedCard({ session, keeper, onSaves }: Props) {
  const stopped = useGame(session, (game) => game.stopped);
  const [problem, setProblem] = useState<string>();
  if (stopped === undefined) return null;
  const record = (from: GameKeeper): void => {
    setProblem(undefined);
    downloadRecording(from, session).catch((error: unknown) => setProblem(messageOf(error)));
  };
  return (
    <div class="panel decision broke" role="alertdialog" aria-label="The game has stopped">
      <div class="kicker">Something went wrong</div>
      <b>The game has stopped</b>
      <div class="note">
        {keeper
          ? 'Please send Lucas a recording, so the fault can be found. You can go on from a save, but it may stop at the same moment again.'
          : 'It cannot go on from here. Please tell Lucas what it says.'}
      </div>
      <div class="note">It says: {stopped}</div>
      {problem && <div class="note warn">{problem}</div>}
      <div class="acts">
        {keeper && (
          <button class="btn main" onClick={() => record(keeper)}>
            Save a recording
          </button>
        )}
        {onSaves && (
          <button class="btn" onClick={onSaves}>
            Saved games
          </button>
        )}
        <button class={keeper ? 'btn' : 'btn main'} onClick={() => location.reload()}>
          Start a new game
        </button>
      </div>
    </div>
  );
}
