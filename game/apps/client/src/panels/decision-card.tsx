import type { SessionView } from '../session/session-view.ts';
import { useGame } from './use-session.ts';

export function DecisionCard({ session }: { session: SessionView }) {
  const decision = useGame(session, (game) => game.decision);
  if (!decision) return null;
  const { id, kind, title, text, options } = decision;
  return (
    <div class="panel decision" role="alertdialog" aria-label={title}>
      <div class="kicker">{kind} · game paused</div>
      <b>{title}</b>
      <div class="note">{text}</div>
      <div class="opts">
        {options.map((option, i) => (
          <button
            key={option.title}
            class="opt"
            onClick={() => session.send({ type: 'AnswerDecision', id, option: i })}
          >
            {option.suggestedBy && <span class="rec">{option.suggestedBy} suggests</span>}
            {option.title}
            <small>{option.effect}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
