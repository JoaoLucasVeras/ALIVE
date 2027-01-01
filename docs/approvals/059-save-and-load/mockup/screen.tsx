// The save and load screen as it would look. It is the look to approve; the game's own screen is built after that.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Save } from './saves.ts';
import { dayText, stateOf } from './saves.ts';

const Icon = ({ path }: { path: string }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d={path} /></svg>
);
const DOWN = 'M8 2v8M4.5 7 8 10.5 11.5 7M2.5 13.5h11', BIN = 'M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.7 6.8v4M9.3 6.8v4';

export interface Actions { load: (save: Save) => void; remove: (save: Save) => void; say: (text: string) => void }

function Row({ save, newest, act }: { save: Save; newest: boolean; act: Actions }) {
  const [asking, setAsking] = useState(false), title = save.name ?? 'Automatic save', about = `${title}, ${save.at}`;
  return (
    <li class={`save ${save.problem ? 'refused' : ''}`}>
      <div class="what">
        <b>{title}</b>{newest && <em>Newest</em>}
        <span>{dayText(stateOf(save.day))}</span>
        <small>{save.at} · {save.size}</small>
      </div>
      {asking ? (
        <div class="acts ask" role="group" aria-label={`Delete ${about}?`}>
          <span>Delete for good?</span>
          <button class="btn danger" onClick={() => act.remove(save)}>Delete</button>
          <button class="btn" ref={(e) => e?.focus()} onClick={() => setAsking(false)}>Keep</button>
        </div>
      ) : (
        <div class="acts">
          <button class="icon" title="Download as a file" aria-label={`Download ${about}`} onClick={() => act.say(`In the game, your browser would now download “${save.game}, year ${stateOf(save.day).date.year}.alive-save”.`)}><Icon path={DOWN} /></button>
          <button class="icon" title="Delete" aria-label={`Delete ${about}`} onClick={() => setAsking(true)}><Icon path={BIN} /></button>
          {!save.problem && <button class="btn load" aria-label={`Load ${about}`} onClick={() => act.load(save)}>Load</button>}
        </div>
      )}
      {save.problem && <p class="why">{save.problem}</p>}
    </li>
  );
}

export interface ScreenProps {
  saves: readonly Save[];
  /** The game that is open. Left out before a game, where there is nothing to save. */
  playing?: { game: string; suggested: string; saved: string; onSave: (name: string) => void } | undefined;
  act: Actions;
  onClose: () => void;
}
export function SavesScreen({ saves, playing, act, onClose }: ScreenProps) {
  const heading = useRef<HTMLHeadingElement>(null), list = useRef<HTMLDivElement>(null), [name, setName] = useState(playing?.suggested ?? '');
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  // At once, so a quick Esc already closes it.
  useLayoutEffect(() => {
    const onKey = (event: KeyboardEvent): void => void (event.key === 'Escape' && onClose());
    addEventListener('keydown', onKey); return () => removeEventListener('keydown', onKey);
  }, [onClose]);
  // Says that there is more below.
  const edge = (): void => { const e = list.current; e?.classList.toggle('below', e.scrollHeight - e.clientHeight - e.scrollTop > 6); };
  useEffect(edge);
  const games = [...new Set([...(playing ? [playing.game] : []), ...saves.map(({ game }) => game)])];
  return (
    <div class="veil">
      <div class="saves" role="dialog" aria-modal="true" aria-labelledby="savesTitle">
        <header>
          <div><h2 id="savesTitle" tabIndex={-1} ref={heading}>Saved games</h2><small>{playing ? `The game waits while you are here. ${playing.saved}` : 'Pick one and go on where you were.'}</small></div>
          <button class="close" aria-label="Close" onClick={onClose}>×</button>
        </header>
        {playing && (
          <form class="now" onSubmit={(event) => { event.preventDefault(); playing.onSave(name.trim() || playing.suggested); if (list.current) list.current.scrollTop = 0; }}>
            <label for="saveName">Name of this save</label>
            <input id="saveName" maxLength={40} value={name} onInput={(event) => setName(event.currentTarget.value)} />
            <button class="btn main">Save now</button>
          </form>
        )}
        <div class="list" ref={list} onScroll={edge} tabIndex={0} role="region" aria-label="Your saves">
          {games.map((game) => {
            const own = saves.filter((save) => save.game === game);
            return (
              <section key={game}>
                <h3><span class="emblem" aria-hidden="true">{game[0]}</span>{game}{game === playing?.game && <small>this game</small>}</h3>
                {own.length ? <ul>{own.map((save, i) => <Row key={save.id} save={save} newest={i === 0 && !save.problem} act={act} />)}</ul> : <p class="none">Nothing saved yet.</p>}
              </section>
            );
          })}
          {!games.length && <p class="none">No saves in this browser yet.</p>}
        </div>
        <footer>
          <p>Saves stay in this browser, and clearing its data deletes them. Download the ones you want to be sure of.</p>
          <div class="acts">
            <button class="btn" onClick={() => act.say('In the game, you would now pick a file with the ending .alive-save from your device.')}>Load a file…</button>
            {playing && <button class="btn" title="Everything that happened in this game, as a small file. Send it to Lucas when something looks wrong." onClick={() => act.say(`In the game, your browser would now download “${playing.game}.alive-recording”, with everything since the first day.`)}>Save a recording</button>}
            {playing && <small>Found a bug? Send Lucas a recording.</small>}
          </div>
        </footer>
      </div>
    </div>
  );
}

/** What somebody sees who comes back: the newest game, ready to go on. */
export function WelcomeBack({ save, others, onGoOn, onSaves, onNew }: { save: Save; others: number; onGoOn: () => void; onSaves: () => void; onNew: () => void }) {
  return (
    <div class="story side">
      <div class="head"><b>ALIVE</b></div>
      <div class="words">
        <div class="life back">
          <header><h2>Welcome back</h2><small>Your people are as you left them.</small></header>
          <div class="last"><span class="emblem" aria-hidden="true">{save.game[0]}</span><div><b>{save.game}</b><span>{dayText(stateOf(save.day))}</span><small>Saved by itself · {save.at}</small></div></div>
          <footer><button class="btn quiet" onClick={onNew}>New game</button><span><button class="btn" onClick={onSaves}>Saved games ({others})</button><button class="btn main" onClick={onGoOn}>Go on</button></span></footer>
        </div>
      </div>
    </div>
  );
}

export function NotSaved({ onSaves, onClose }: { onSaves: () => void; onClose: () => void }) {
  return (
    <div class="panel unsaved" role="alert">
      <div><b>The game could not save by itself</b><span>This browser has no room left. Delete a save you don’t need, or download this game as a file.</span></div>
      <button class="btn" onClick={onSaves}>Saved games</button><button class="close" aria-label="Close" onClick={onClose}>×</button>
    </div>
  );
}

export function Stopped({ act, onSaves, onNew }: { act: Actions; onSaves: () => void; onNew: () => void }) {
  return (
    <div class="panel decision broke" role="alertdialog" aria-label="The game has stopped">
      <div class="kicker">Something went wrong</div>
      <b>The game has stopped</b>
      <div class="note">Please send Lucas a recording, so the fault can be found. You can go on from a save, but it may stop at the same moment again.</div>
      <div class="note">It says: world.stores[0] is not a whole number</div>
      <div class="acts">
        <button class="btn main" onClick={() => act.say('In the game, your browser would now download “Ashvale.alive-recording”, up to the fault.')}>Save a recording</button>
        <button class="btn" onClick={onSaves}>Saved games</button>
        <button class="btn" onClick={onNew}>Start a new game</button>
      </div>
    </div>
  );
}
