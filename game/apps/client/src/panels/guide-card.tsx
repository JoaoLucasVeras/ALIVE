import { useEffect, useState } from 'preact/hooks';
import type { SessionView } from '../session/session-view.ts';
import { useGame } from './use-session.ts';

const PRAISE_AFTER = 2500; // milliseconds after the first order is done

interface Props {
  session: SessionView;
  /** Out of sight, but it still remembers what the player has seen. */
  hidden: boolean;
  onGiveOrder: () => void;
}

/** Asks for the first order, and says so once it is done. */
export function GuideCard({ session, hidden, onGiveOrder }: Props) {
  const { civ, running, canOrder, firstDone, waiting } = useGame(session, (game) => ({
    civ: game.civ,
    running: game.orders.length,
    canOrder: game.offers.length > 0,
    firstDone: game.ordersFinished > 0,
    // A decision needs an answer, and a stopped game cannot go on, so those go first.
    waiting: game.decision !== undefined || game.stopped !== undefined,
  }));
  const [praise, setPraise] = useState<'not yet' | 'shown' | 'read'>('not yet');
  useEffect(() => {
    if (!firstDone) return;
    const timer = setTimeout(() => setPraise('shown'), PRAISE_AFTER);
    return () => clearTimeout(timer);
  }, [firstDone]);

  if (hidden || waiting) return null;
  if (!firstDone && canOrder && running === 0) {
    return (
      <div class="panel decision guide" role="region" aria-label="Your first order">
        <div class="kicker">Your first order</div>
        <b>What should your people do first?</b>
        <div class="note">
          Up to three orders can run at once. Each one takes time, and the game goes on around it.
        </div>
        <div class="acts">
          <button class="btn main" onClick={onGiveOrder}>
            Give your first order
          </button>
        </div>
      </div>
    );
  }
  if (praise !== 'shown') return null;
  return (
    <div class="panel decision guide" role="region" aria-label="Your first order is done">
      <div class="kicker">Your first order is done</div>
      <b>{civ} has taken its first step.</b>
      <div class="note">
        You can keep giving orders. The rest of the Stone era is not built yet.
      </div>
      <div class="acts">
        <button class="btn main" onClick={() => setPraise('read')}>
          Keep playing
        </button>
      </div>
    </div>
  );
}
