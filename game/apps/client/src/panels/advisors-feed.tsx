import type { SessionView } from '../session/session-view.ts';
import { ADVISOR_COLOURS } from './advisor-colours.ts';
import { useGame } from './use-session.ts';

export function AdvisorsFeed({ session }: { session: SessionView }) {
  const messages = useGame(session, (game) => game.messages);
  return (
    <div class="panel advisors" role="region" aria-label="Advisors">
      <h2>Advisors</h2>
      <div class="feed" role="log" aria-label="What your advisors say" tabIndex={0}>
        {messages.length === 0 && <div class="note">Your advisors have nothing to report yet.</div>}
        {messages.map(({ id, advisor, text, warning }) => (
          <div key={id} class={`msg ${warning ? 'warn' : ''}`}>
            <div class="av" style={{ background: ADVISOR_COLOURS[advisor] }} aria-hidden="true">
              {advisor.charAt(0)}
            </div>
            <div class="text">
              <b>{advisor}</b> {text}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
