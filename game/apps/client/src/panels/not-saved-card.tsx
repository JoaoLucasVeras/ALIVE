import { useEffect, useState } from 'preact/hooks';
import type { GameKeeper } from '../session/game-keeper.ts';
import { NO_ROOM } from '../session/save-store.ts';

/** Says that the game could not save by itself. The game goes on. */
export function NotSavedCard({ keeper, onSaves }: { keeper: GameKeeper; onSaves: () => void }) {
  const [problem, setProblem] = useState(keeper.problem);
  const [closed, setClosed] = useState(false);
  useEffect(
    () =>
      keeper.subscribe(() => {
        setProblem(keeper.problem);
        setClosed(false);
      }),
    [keeper],
  );
  if (problem === undefined || closed) return null;
  const advice =
    problem === NO_ROOM
      ? 'Delete a save you don’t need, or download this game as a file.'
      : 'Download this game as a file before you leave.';
  return (
    <div class="panel unsaved" role="alert">
      <div>
        <b>The game could not save by itself</b>
        <span>
          {problem} {advice}
        </span>
      </div>
      <button class="btn" onClick={onSaves}>
        Saved games
      </button>
      <button class="close" aria-label="Close" onClick={() => setClosed(true)}>
        ×
      </button>
    </div>
  );
}
