import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { download } from '../session/download.ts';
import type { GameKeeper } from '../session/game-keeper.ts';
import { messageOf } from '../session/game-keeper.ts';
import type { SaveInfo } from '../session/save-list.ts';
import type { SaveShelf } from '../session/save-shelf.ts';
import { fileName, lastSaved } from '../session/save-words.ts';
import type { SessionView } from '../session/session-view.ts';
import { SaveRow } from './save-row.tsx';
import { useShowMore } from './use-show-more.ts';
import { useGame } from './use-session.ts';

/**
 * Goes on with a save of this browser, or with a file. It takes the place of everything on the
 * screen, or fails with a message for the player, and then all stays as it was.
 */
export type LoadGame = (from: SaveInfo | Uint8Array, options?: LoadOptions) => Promise<void>;
export interface LoadOptions {
  /** Leaves the game that is open even if it cannot be saved first. */
  evenUnsaved?: boolean;
}

export interface SavesProps {
  shelf: SaveShelf;
  /** The game that is open. Left out before a game, where there is nothing to save. */
  playing?: { keeper: GameKeeper; session: SessionView };
  load: LoadGame;
  onClose: () => void;
}

/** A game could not be saved before another one was loaded. */
export class NotSavedFirst extends Error {}

interface Note {
  text: string;
  act?: { name: string; run: () => void };
}

/** The list of saves, over the game or the first screen. */
export function SavesScreen({ shelf, playing, load, onClose }: SavesProps) {
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [, draw] = useState(0);
  const [note, setNote] = useState<Note>();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const stop = shelf.subscribe(() => draw((count) => count + 1));
    if (shelf.works) void shelf.look().catch((error: unknown) => console.error(error));
    return stop;
  }, [shelf]);
  useKeyboard(box, onClose);
  useShowMore(list);

  /** Does one thing at a time, and says what went wrong. */
  const run = (work: () => Promise<void>, onFail?: (error: unknown) => Note): void => {
    if (busy) return;
    setBusy(true);
    setNote(undefined);
    work()
      .catch((error: unknown) => {
        console.error(error);
        setNote(onFail?.(error) ?? { text: messageOf(error) });
      })
      .finally(() => setBusy(false));
  };
  const open = (from: SaveInfo | Uint8Array, evenUnsaved = false): void =>
    run(
      () => load(from, { evenUnsaved }),
      (error) =>
        error instanceof NotSavedFirst
          ? {
              text: `${error.message} If you load another game now, what you played since is lost.`,
              act: { name: 'Load it anyway', run: () => open(from, true) },
            }
          : { text: messageOf(error) },
    );

  const here = playing?.keeper.game;
  const games = [...new Set([...(here ? [here] : []), ...shelf.list.map(({ game }) => game)])];
  const [game, stopped] = [playing?.session.getState(), playing?.session.getState().stopped];
  const last = lastSaved(playing?.keeper.last?.at, Date.now());
  const intro = !playing
    ? 'Pick one and go on where you were.'
    : stopped === undefined
      ? `The game waits while you are here. ${last}`
      : 'This game has stopped. Pick a save to go on.';
  return (
    <div class="veil">
      <div ref={box} class="saves" role="dialog" aria-modal="true" aria-labelledby="savesTitle">
        <header>
          <div>
            <h2 id="savesTitle" tabIndex={-1}>
              Saved games
            </h2>
            <small>{intro}</small>
          </div>
          <button class="close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>
        {playing && stopped === undefined && (
          <SaveNow
            session={playing.session}
            busy={busy}
            onSave={(name) =>
              run(
                async () => {
                  await playing.keeper.save(name);
                  if (list.current) list.current.scrollTop = 0;
                },
                (error) => ({
                  text: `This game was not saved. ${messageOf(error)}`,
                  act: {
                    name: 'Download it instead',
                    run: () =>
                      run(async () => {
                        const { civ, date } = playing.session.getState();
                        const file = await playing.keeper.file();
                        await download(fileName(civ, date.year, 'save'), file);
                      }),
                  },
                }),
              )
            }
          />
        )}
        {note && (
          <div class="problem-note" role="alert">
            {note.text} {note.act && <button onClick={note.act.run}>{note.act.name}</button>}
          </div>
        )}
        <div class="list" ref={list} tabIndex={0} role="region" aria-label="Your saves">
          {games.map((id) => {
            const own = shelf.list.filter((save) => save.game === id);
            const people = (id === here ? game?.civ : undefined) ?? own[0]?.people ?? '';
            return (
              <section key={id}>
                <h3>
                  <span class="emblem" aria-hidden="true">
                    {Array.from(people)[0]?.toUpperCase()}
                  </span>
                  {people}
                  {id === here && <small>this game</small>}
                </h3>
                {own.length === 0 && <p class="none">Nothing saved yet.</p>}
                <ul>
                  {own.map((save, i) => (
                    <SaveRow
                      key={save.id}
                      save={save}
                      newest={i === 0 && !shelf.problem(save)}
                      problem={shelf.problem(save)}
                      busy={busy}
                      onLoad={() => open(save)}
                      onDownload={() =>
                        run(async () =>
                          download(
                            fileName(save.people, save.date.year, 'save'),
                            await shelf.file(save.id),
                          ),
                        )
                      }
                      onDelete={() =>
                        run(async () => {
                          await shelf.remove(save.id);
                          list.current?.focus();
                        })
                      }
                    />
                  ))}
                </ul>
              </section>
            );
          })}
          {games.length === 0 && <p class="none">No saves in this browser yet.</p>}
        </div>
        <footer>
          <p>
            {shelf.works
              ? 'Saves stay in this browser, and clearing its data deletes them. Download the ones you want to be sure of.'
              : 'This browser does not let the game keep saves. Download your game as a file before you leave.'}
          </p>
          <div class="acts">
            <PickFile busy={busy} onPick={(file) => open(file)} />
            {playing && (
              <>
                <button
                  class="btn"
                  title="Everything that happened in this game, as a small file."
                  disabled={busy}
                  onClick={() => run(() => downloadRecording(playing.keeper, playing.session))}
                >
                  Save a recording
                </button>
                <small>Found a bug? Send Lucas a recording.</small>
              </>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}

/** The player names a save. The name follows the game until they type one. */
function SaveNow({
  session,
  busy,
  onSave,
}: {
  session: SessionView;
  busy: boolean;
  onSave: (name: string) => void;
}) {
  const { year, season } = useGame(session, ({ date }) => date);
  const usual = `Year ${year}, ${season}`;
  const [name, setName] = useState<string>();
  return (
    <form
      class="now"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(name?.trim() || usual);
      }}
    >
      <label for="saveName">Name of this save</label>
      <input
        id="saveName"
        autocomplete="off"
        maxLength={40}
        value={name ?? usual}
        onInput={(event) => setName(event.currentTarget.value)}
      />
      <button class="btn main" disabled={busy}>
        Save now
      </button>
    </form>
  );
}

function PickFile({ busy, onPick }: { busy: boolean; onPick: (file: Uint8Array) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button class="btn" disabled={busy} onClick={() => input.current?.click()}>
        Load a file…
      </button>
      <input
        ref={input}
        type="file"
        hidden
        aria-label="A saved game"
        onChange={(event) => {
          const field = event.currentTarget;
          const [file] = field.files ?? [];
          // The same file can be picked again.
          void file?.arrayBuffer().then((bytes) => onPick(new Uint8Array(bytes)));
          field.value = '';
        }}
      />
    </>
  );
}

export async function downloadRecording(keeper: GameKeeper, session: SessionView): Promise<void> {
  const { civ, date } = session.getState();
  await download(fileName(civ, date.year, 'recording'), await keeper.recording());
}

/** The screen has the whole keyboard: nothing behind it moves, and Tab stays inside. */
function useKeyboard(box: { current: HTMLDivElement | null }, onClose: () => void): void {
  const close = useRef(onClose);
  close.current = onClose;
  // At once, so a quick Esc already closes it.
  useLayoutEffect(() => {
    box.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent): void => {
      event.stopPropagation();
      if (event.key === 'Escape') close.current();
      if (event.key !== 'Tab') return;
      const can = [
        ...(box.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not([hidden]), [tabindex="0"]',
        ) ?? []),
      ];
      const at = can.findIndex((one) => one === document.activeElement);
      const inside = box.current?.contains(document.activeElement) ?? false;
      const [first, last] = [can[0], can.at(-1)];
      const wraps = event.shiftKey ? at <= 0 : at === can.length - 1 || !inside;
      if (!wraps) return;
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, []);
}
