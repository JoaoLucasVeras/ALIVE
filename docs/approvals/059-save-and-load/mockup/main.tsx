// The mockup's page: the save and load screen over the game's own panels, which show real days of two worlds.
import { render } from 'preact';
import { useState } from 'preact/hooks';
import { showPanels } from '../../../../game/apps/client/src/panels/app.tsx';
import type { MapControl } from '../../../../game/apps/client/src/panels/small-map.tsx';
import { Selection } from '../../../../game/apps/client/src/session/selection.ts';
import type { GameState, SessionView } from '../../../../game/apps/client/src/session/session-view.ts';
import { THEMES } from '../../../../game/apps/client/src/theme.ts';
import type { DayName, Save } from './saves.ts';
import { BROKEN, SAVES, stateOf } from './saves.ts';
import { NotSaved, SavesScreen, Stopped, WelcomeBack } from './screen.tsx';

declare const MAPS: Record<string, string>;
type View = 'game' | 'saves' | 'back' | 'refused' | 'full' | 'broke';
const WORDS: Record<View, string> = {
  game: 'The only new thing while you play is the “Saves” button at the top right. The game saves by itself without a word.',
  saves: 'Save now, load, download or delete. Everything here works, and Load really changes the day behind it.',
  back: 'What you see when you open the game again. Without a save, the game begins with the new game screen, as now.',
  refused: 'A save that cannot be loaded stays in the list and says why. The game behind it goes on as before.',
  full: 'If saving by itself fails, the game says so at once, and goes on.',
  broke: 'The card for a fault in the game now offers a recording and your saves. The fault here is an example.',
};
const $ = (id: string): HTMLElement => document.getElementById(id)!, all = (what: string) => document.querySelectorAll<HTMLElement>(what);
let view: View = 'saves', dark = matchMedia('(prefers-color-scheme: dark)').matches, saves: Save[] = [...SAVES], nextId = 100, closed = false;

let state: GameState = stateOf('ash470');
const listeners = new Set<() => void>();
const session: SessionView = {
  subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener); }, getState: () => state, region: () => undefined,
  send: (command) => { if (command.type === 'SetSpeed') setState({ ...state, speed: command.speed }); },
};
function setState(next: GameState): void { state = next; for (const listener of listeners) listener(); }
let canvas: HTMLCanvasElement | undefined;
const map: MapControl = { showOn: (to) => { canvas = to; paint(); }, goTo() {}, showRegion() {}, uncover() {}, level: () => 'Regional', setLevel() {}, onLevelChange() {} };
/** The small map shows the large one's picture, which is all the mockup has. */
function paint(): void {
  if (!canvas) return;
  const to = canvas, image = new Image(); to.width = 440; to.height = 280;
  image.onload = () => to.getContext('2d')?.drawImage(image, 0, 0, to.width, to.height); image.src = MAPS[`${season()}-${dark ? 'dark' : 'light'}`]!;
}
const season = (): string => (state.date.season === 'Winter' ? 'winter' : 'summer');
const say = (text: string): void => void ($('words').textContent = text);

function Layer() {
  const [, again] = useState(0), draw = (): void => { redraw(); again((n) => n + 1); }, go = (next: View) => (): void => { show(next); };
  const act = {
    say,
    load(save: Save) { current = save.day; setState({ ...stateOf(save.day as DayName), speed: 1 }); show('game'); say(`${save.name ?? 'The automatic save'} is open, and the game goes on from that moment with its messages.`); },
    remove(save: Save) { saves = saves.filter((one) => one !== save); draw(); },
  };
  const list = view === 'refused' ? [...saves, ...BROKEN.filter((one) => !gone.has(one.id))] : saves;
  const remove = (save: Save): void => { gone.add(save.id); act.remove(save); };
  const [newest] = saves, before = view === 'back';
  const screen = (view === 'saves' || view === 'refused') && (
    <SavesScreen key={view} saves={list} act={{ ...act, remove }} onClose={go(fromBack ? 'back' : 'game')} playing={fromBack ? undefined : {
      game: state.civ, suggested: `Year ${state.date.year}, ${state.date.season}`, saved: 'Last saved 1 minute ago.',
      onSave(name) { saves = [{ id: nextId++, game: state.civ, name, day: current, at: 'Just now', size: saves[0]?.size ?? '68 KB' }, ...saves]; draw(); },
    }} />
  );
  return <>
    {before && (newest ? <WelcomeBack save={newest} others={saves.length} onGoOn={() => act.load(newest)} onSaves={() => { fromBack = true; show('saves'); }} onNew={() => say('In the game, the new game screen would open now. It gets a “Saved games” button at the top right, so you can still go back.')} /> : null)}
    {screen}
    {view === 'full' && !closed && <NotSaved onSaves={go('saves')} onClose={() => { closed = true; draw(); }} />}
    {view === 'broke' && <Stopped act={act} onSaves={go('saves')} onNew={go('back')} />}
  </>;
}
const gone = new Set<number>();
let fromBack = false, current: DayName = 'ash470';

function redraw(): void {
  const theme = dark ? 'dark' : 'light', first = view === 'back' || fromBack; document.documentElement.dataset.theme = theme;
  for (const [key, colour] of Object.entries(THEMES[theme])) $('stage').style.setProperty(`--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, colour);
  $('map').style.backgroundImage = `url(${MAPS[first ? `first-${$('stage').clientWidth < 700 ? 'phone' : 'wide'}-${theme}` : `${season()}-${theme}`]})`; $('map').classList.toggle('first', first);
  $('live').hidden = first;
  for (const b of all('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === view)); $('dark').setAttribute('aria-pressed', String(dark)); paint();
}
function show(next: View): void {
  if (next !== 'saves') fromBack = false;
  view = next; closed = false; say(WORDS[next]); redraw(); render(null, $('layer')); render(<Layer />, $('layer'));
  for (const e of all('#live button,#live input,#live select')) e.tabIndex = view === 'game' ? 0 : -1;
  if (next === 'game') document.querySelector<HTMLElement>('.toSaves')?.focus({ preventScroll: true });
}
showPanels($('live'), { session, map, selection: new Selection() });
const enter = document.createElement('button'); enter.className = 'btn toSaves'; enter.textContent = 'Saves'; enter.title = 'Save, load, or go back to an older save'; enter.onclick = () => show('saves'); document.querySelector('.clock')!.append(enter);
for (const b of all('[data-view]')) b.onclick = () => { fromBack = false; show(b.dataset.view as View); };
$('dark').onclick = () => { dark = !dark; redraw(); }; new ResizeObserver(redraw).observe($('stage')); show('saves');
