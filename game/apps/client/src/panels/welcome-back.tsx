import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { messageOf } from '../session/game-keeper.ts';
import type { SaveInfo } from '../session/save-list.ts';
import { savedDay, savedWhen } from '../session/save-words.ts';
import type { SavesProps } from './saves-screen.tsx';
import { SavesScreen } from './saves-screen.tsx';

interface Props {
  /** The saves in this browser, with at least one that can be loaded. */
  saves: Omit<SavesProps, 'onClose'>;
  onNew: () => void;
}

/** The newest save that can be loaded. */
export const newestSave = (shelf: SavesProps['shelf']): SaveInfo | undefined =>
  shelf.list.find((save) => shelf.problem(save) === undefined);

/** The first thing somebody sees who comes back: their newest game, ready to go on. */
function WelcomeBack({ saves, onNew }: Props) {
  const { shelf, load } = saves;
  const heading = useRef<HTMLHeadingElement>(null);
  const [, draw] = useState(0);
  const [showsSaves, setShowsSaves] = useState(false);
  const [opening, setOpening] = useState(false);
  const [problem, setProblem] = useState<string>();
  useEffect(() => shelf.subscribe(() => draw((count) => count + 1)), [shelf]);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const save = newestSave(shelf);
  // The last one was deleted, or cannot be loaded.
  const none = save === undefined && !showsSaves;
  useEffect(() => void (none && onNew()), [none]);

  const goOn = (from: SaveInfo): void => {
    setOpening(true);
    setProblem(undefined);
    load(from).catch((error: unknown) => {
      console.error(error);
      setOpening(false);
      setProblem(messageOf(error));
    });
  };
  return (
    <>
      <div class="story side">
        <div class="head">
          <b>ALIVE</b>
        </div>
        <div class="words">
          <div class="life back" aria-busy={opening}>
            <header>
              <h2 tabIndex={-1} ref={heading}>
                Welcome back
              </h2>
              <small>Your people are as you left them.</small>
            </header>
            {save && (
              <div class="last">
                <span class="emblem" aria-hidden="true">
                  {Array.from(save.people)[0]?.toUpperCase()}
                </span>
                <div>
                  <b>{save.people}</b>
                  <span>{savedDay(save)}</span>
                  <small>
                    {save.name ?? 'Saved by itself'} · {savedWhen(save.at, Date.now())}
                  </small>
                </div>
              </div>
            )}
            {problem && (
              <div class="problem-note" role="alert">
                {problem}
              </div>
            )}
            <footer>
              <button class="btn quiet" disabled={opening} onClick={onNew}>
                New game
              </button>
              <span>
                <button class="btn" disabled={opening} onClick={() => setShowsSaves(true)}>
                  Saved games ({shelf.list.length})
                </button>
                <button
                  class="btn main"
                  disabled={opening || !save}
                  onClick={() => save && goOn(save)}
                >
                  {opening ? 'Opening…' : 'Go on'}
                </button>
              </span>
            </footer>
          </div>
        </div>
      </div>
      {showsSaves && <SavesScreen {...saves} onClose={() => setShowsSaves(false)} />}
    </>
  );
}

export function showWelcomeBack(place: HTMLElement, props: Props): void {
  render(<WelcomeBack {...props} />, place);
}
