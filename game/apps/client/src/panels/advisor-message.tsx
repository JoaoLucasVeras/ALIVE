import type { Message } from '../session/session-view.ts';
import { ADVISOR_COLOURS } from './advisor-colours.ts';

interface Props {
  message: Message;
  onPlace: (place: NonNullable<Message['place']>) => void;
}

const PIN =
  'M6 1a3.4 3.4 0 0 1 3.4 3.4C9.4 7 6 11 6 11S2.6 7 2.6 4.4A3.4 3.4 0 0 1 6 1Zm0 2.2a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Z';

/** One thing that an advisor said. With a place, all of it is a button that leads there. */
export function AdvisorMessage({ message, onPlace }: Props) {
  const { advisor, level, text, when, place, over } = message;
  const word = over ? 'Over' : { note: '', warning: 'Warning', urgent: 'Urgent' }[level];
  const look = over ? 'past' : { note: 'plain', warning: 'warning', urgent: 'now' }[level];
  const inside = (
    <>
      <span class="av" style={{ background: ADVISOR_COLOURS[advisor] }} aria-hidden="true">
        {advisor.charAt(0)}
      </span>
      <span class="text">
        <span class="who">
          <b>{advisor}</b>
          {word && <em>{word}</em>}
          <small>
            {when}
            {place && (
              <>
                {' · '}
                <i>
                  <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
                    <path d={PIN} fill="currentColor" fill-rule="evenodd" />
                  </svg>
                  {place.name}
                </i>
              </>
            )}
          </small>
        </span>
        <span>{text}</span>
      </span>
    </>
  );
  if (!place) return <div class={`msg ${look}`}>{inside}</div>;
  return (
    <button
      class={`msg ${look}`}
      title={`Show ${place.name} on the map`}
      onClick={() => onPlace(place)}
    >
      {inside}
    </button>
  );
}
