import { useState } from 'preact/hooks';
import type { SaveInfo } from '../session/save-list.ts';
import { fileSize, savedDay, savedWhen } from '../session/save-words.ts';

interface Props {
  save: SaveInfo;
  newest: boolean;
  /** Why it cannot be loaded. */
  problem?: string | undefined;
  /** While something else is going on, nothing can be pressed. */
  busy: boolean;
  onLoad: () => void;
  onDownload: () => void;
  onDelete: () => void;
}

/** One save in the list. */
export function SaveRow({ save, newest, problem, busy, onLoad, onDownload, onDelete }: Props) {
  const [asking, setAsking] = useState(false);
  const title = save.name ?? 'Automatic save';
  const when = savedWhen(save.at, Date.now());
  const about = `${title}, ${when}`;
  return (
    <li class={`save ${problem ? 'refused' : ''}`}>
      <div class="what">
        <b>{title}</b>
        {newest && <em>Newest</em>}
        <span>{savedDay(save)}</span>
        <small>
          {when} · {fileSize(save.size)}
        </small>
      </div>
      {asking ? (
        <div class="acts ask" role="group" aria-label={`Delete ${about}?`}>
          <span>Delete for good?</span>
          <button class="btn danger" disabled={busy} onClick={onDelete}>
            Delete
          </button>
          <button class="btn" ref={focusOnce} onClick={() => setAsking(false)}>
            Keep
          </button>
        </div>
      ) : (
        <div class="acts">
          <button
            class="icon"
            title="Download as a file"
            aria-label={`Download ${about}`}
            disabled={busy}
            onClick={onDownload}
          >
            <Icon path="M8 2v8M4.5 7 8 10.5 11.5 7M2.5 13.5h11" />
          </button>
          <button
            class="icon"
            title="Delete"
            aria-label={`Delete ${about}`}
            disabled={busy}
            onClick={() => setAsking(true)}
          >
            <Icon path="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.7 6.8v4M9.3 6.8v4" />
          </button>
          {!problem && (
            <button class="btn load" aria-label={`Load ${about}`} disabled={busy} onClick={onLoad}>
              Load
            </button>
          )}
        </div>
      )}
      {problem && <p class="why">{problem}</p>}
    </li>
  );
}

/** The safe answer gets the keyboard. Always the same function, so it happens only once. */
const focusOnce = (button: HTMLButtonElement | null): void => button?.focus();

const Icon = ({ path }: { path: string }) => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d={path} />
  </svg>
);
