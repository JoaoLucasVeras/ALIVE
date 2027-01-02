// The mockup's page: the technology tree over the game's own panels, which show real days of three worlds.
import { render } from 'preact';
import { showPanels } from '../../../../game/apps/client/src/panels/app.tsx';
import type { MapControl } from '../../../../game/apps/client/src/panels/small-map.tsx';
import { Selection } from '../../../../game/apps/client/src/session/selection.ts';
import type { GameState, SessionView } from '../../../../game/apps/client/src/session/session-view.ts';
import { THEMES } from '../../../../game/apps/client/src/theme.ts';
import days from './days.json' with { type: 'json' };
import { TechnologyTree } from './screen.tsx';
import type { Tried } from './tree-state.ts';
import { nice } from './tree-state.ts';
import { BY_ID } from './layout.ts';

declare const MAPS: Record<string, string>;
const DAYS = { middle: 'ash-137', start: 'hill-71', dry: 'dry-115', all: 'ash-291' } as const;
type Day = keyof typeof DAYS;
const WORDS: Record<Day, string> = {
  middle: 'Year 3. Three technologies are known, hunting traps are nearly done and basket weaving comes next. Press any technology to see whether your people would pick it, and why.',
  start: 'Year 2. Nothing is being learned at this moment, because other work needs the wood that fire keeping takes.',
  dry: 'Another world, year 2. No reeds grow near this home, so these people cannot learn basket weaving or fishing nets. The tree says so.',
  all: 'Year 5. Everything that version 0.5 has so far is known. The next era waits for its own version.',
};
const $ = (id: string): HTMLElement => document.getElementById(id)!, all = (what: string) => document.querySelectorAll<HTMLElement>(what);
let day: Day = 'middle', dark = matchMedia('(prefers-color-scheme: dark)').matches, far = true, open = true;

/** In the game the research box is always there, also while nothing is being learned. */
function stateOf(name: Day): GameState {
  const { state, tried } = days[DAYS[name]], game = state as unknown as GameState;
  return { ...game, research: game.research ?? { technology: tried.next ? `${nice(BY_ID.get(tried.next)!.name)} next` : 'all learned', percent: -1 } };
}
const tried = (): Tried => days[DAYS[day]].tried as Tried;
let state = stateOf(day);
const listeners = new Set<() => void>();
function setState(next: GameState): void { state = next; for (const listener of listeners) listener(); }
const session: SessionView = {
  subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener); }, getState: () => state, region: () => undefined,
  send: (command) => {
    if (command.type === 'SetSpeed') setState({ ...state, speed: command.speed });
    if (command.type === 'SetFocus') setState({ ...state, guidance: { ...state.guidance, focus: { ...state.guidance.focus, [command.area]: command.level } } });
  },
};
let canvas: HTMLCanvasElement | undefined;
const map: MapControl = { showOn: (to) => { canvas = to; paint(); }, goTo() {}, showRegion() {}, uncover() {}, level: () => 'Regional', setLevel() {}, onLevelChange() {} };
const picture = (): string => MAPS[`${state.date.season === 'Winter' ? 'winter' : 'summer'}-${dark ? 'dark' : 'light'}`]!;
/** The small map shows the large one's picture, which is all the mockup has. */
function paint(): void { if (!canvas) return; const to = canvas, image = new Image(); to.width = 440; to.height = 280; image.onload = () => to.getContext('2d')?.drawImage(image, 0, 0, to.width, to.height); image.src = picture(); }

/** Makes the research box a button. */
function enter(): void {
  const box = [...document.querySelectorAll<HTMLElement>('#live .res > div')].find((one) => one.textContent?.startsWith('Research')); if (!box) return;
  box.classList.add('toTree'); box.setAttribute('role', 'button'); box.tabIndex = 0; box.title = 'Open the technology tree'; box.setAttribute('aria-expanded', String(open)); box.onclick = () => toggle(); box.onkeydown = (event) => { if (event.key === 'Enter') toggle(); };
  let button = document.querySelector<HTMLElement>('.toggles .tree-button');
  if (!button) { button = document.createElement('button'); button.className = 'tree-button'; button.textContent = 'Research'; button.onclick = () => toggle(); document.querySelector('.toggles')!.append(button); }
}
function toggle(to = !open): void { open = to; draw(); if (!open) document.querySelector<HTMLElement>('.toTree')?.focus({ preventScroll: true }); }

function draw(): void {
  const theme = dark ? 'dark' : 'light'; document.documentElement.dataset.theme = theme;
  for (const [key, colour] of Object.entries(THEMES[theme])) $('stage').style.setProperty(`--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, colour);
  $('map').style.backgroundImage = `url(${picture()})`; paint(); $('words').textContent = WORDS[day];
  for (const b of all('[data-day]')) b.setAttribute('aria-pressed', String(b.dataset.day === day));
  for (const b of all('[data-far]')) b.setAttribute('aria-pressed', String((b.dataset.far === 'all') === far)); $('dark').setAttribute('aria-pressed', String(dark));
  render(open ? <TechnologyTree key={day} session={session} now={tried()} people={state.settlements.reduce((sum, home) => sum + home.people, 0)} far={far} onClose={() => toggle(false)} /> : null, $('layer'));
  enter();
}
showPanels($('live'), { session, map, selection: new Selection() });
for (const b of all('[data-day]')) b.onclick = () => { day = b.dataset.day as Day; setState(stateOf(day)); open = true; setTimeout(draw, 40); };
for (const b of all('[data-far]')) b.onclick = () => { far = b.dataset.far === 'all'; open = true; draw(); };
$('dark').onclick = () => { dark = !dark; draw(); };
draw(); setTimeout(draw, 60);
