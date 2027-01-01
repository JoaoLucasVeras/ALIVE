import { useEffect, useRef, useState } from 'preact/hooks';
import type { Advisor, Message, SessionView } from '../session/session-view.ts';
import { ADVISOR_COLOURS } from './advisor-colours.ts';
import { AdvisorMessage } from './advisor-message.tsx';
import { useShowMore } from './use-show-more.ts';
import { useGame } from './use-session.ts';

const ADVISORS: readonly Advisor[] = ['Steward', 'Pathfinder', 'Scholar', 'Envoy'];
/** Screens with little room start without the lines of the advisors. */
const SMALL = '(max-width: 860px), (max-height: 720px)';

interface Props {
  session: SessionView;
  /** Somebody clicked a message about a place. */
  onPlace: (place: NonNullable<Message['place']>) => void;
}

/** What the advisors say. What is urgent stays on top until the danger is over. */
export function AdvisorsFeed({ session, onPlace }: Props) {
  const { messages, advisors } = useGame(session, (game) => ({
    messages: game.messages,
    advisors: game.advisors,
  }));
  const [open, setOpen] = useState(() => !matchMedia(SMALL).matches);
  const panel = useRef<HTMLDivElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  useShowMore(feed);
  useEffect(() => tellHeight(panel.current), []);
  const isUrgent = ({ level, over }: Message): boolean => level === 'urgent' && !over;
  const news = messages.filter((message) => !isUrgent(message));
  return (
    <div ref={panel} id="advisors" class="panel advisors" role="region" aria-label="Advisors">
      <div class="head">
        <h2>Advisors</h2>
        <button
          id="adviceLines"
          aria-expanded={open}
          aria-controls="lines"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Hide status' : 'Show status'}
        </button>
      </div>
      <div class="urgent" role="alert">
        {messages.filter(isUrgent).map((message) => (
          <AdvisorMessage key={message.id} message={message} onPlace={onPlace} />
        ))}
      </div>
      <div id="lines" hidden={!open}>
        {ADVISORS.map((advisor) => (
          <div key={advisor} class={advisors[advisor].waits ? 'waits' : ''}>
            <span
              class="av small"
              style={{ background: ADVISOR_COLOURS[advisor] }}
              aria-hidden="true"
            >
              {advisor.charAt(0)}
            </span>
            <b>{advisor}</b>
            <span>{advisors[advisor].text}</span>
          </div>
        ))}
      </div>
      <div ref={feed} class="feed" role="log" aria-label="What your advisors say" tabIndex={0}>
        {news.length === 0 && <div class="note">No news yet.</div>}
        {news.map((message) => (
          <AdvisorMessage key={message.id} message={message} onPlace={onPlace} />
        ))}
      </div>
    </div>
  );
}

/** The panels above end where this one begins, however much there is to say. */
function tellHeight(panel: HTMLDivElement | null): (() => void) | undefined {
  const around = panel?.parentElement;
  if (!panel || !around) return undefined;
  const watch = new ResizeObserver(() => {
    around.style.setProperty('--advisors', `${panel.offsetHeight}px`);
  });
  watch.observe(panel);
  return () => watch.disconnect();
}
