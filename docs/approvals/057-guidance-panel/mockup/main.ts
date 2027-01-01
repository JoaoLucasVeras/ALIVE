// The mockup's page: the guidance panel over a picture of the game, with the game's own rule for settling in.
import { startingGuidance } from '../../../../game/packages/sim/src/index.ts';
import type { FocusArea, FocusLevel, LifeArea, LifeChoice } from '../../../../game/packages/sim/src/index.ts';
import { habitsOf, settleIn } from '../../../../game/packages/sim/src/ai/way-of-life.ts';
import { THEMES } from '../../../../game/apps/client/src/theme.ts';
import { panel } from './panel.ts';
import type { Shown } from './panel.ts';

declare const MAPS: Record<string, string>;
const $ = (id: string): HTMLElement => document.getElementById(id)!, all = (what: string) => document.querySelectorAll<HTMLElement>(what), RULES = { defaults: { time: { daysPerSeason: 15 } } } as Parameters<typeof settleIn>[2];
interface State extends Shown { day: number; since: Map<LifeArea, number> }
const fresh = (counts: FocusArea[] = []): State => { const { focus, wayOfLife } = startingGuidance(); return { guidance: { focus, wayOfLife }, habits: habitsOf(wayOfLife), settled: new Set(), counts: new Set(counts), day: 4, since: new Map() }; };
/** One night goes by. What has settled in says so for three days. */
function night(state: State): void {
  const before = structuredClone(state.habits); settleIn(state.habits, state.guidance.wayOfLife, RULES); state.day += 1;
  for (const area of Object.keys(before) as LifeArea[]) if (before[area].days === 1 && state.habits[area].days === 0) state.since.set(area, state.day);
  state.settled = new Set([...state.since].filter(([, day]) => state.day - day < 3).map(([area]) => area));
}
const STATES: Record<string, { words: string; make: () => State }> = {
  first: { words: 'How the panel looks before you change anything. Try it: pick another choice under Way of life, then press Next day.', make: fresh },
  changed: { words: 'You have just picked “Save for winter”. The panel says what your people will do and when.', make: () => { const s = fresh(); s.guidance.wayOfLife.food = 0; return s; } },
  halfway: { words: 'Six days later. The bar fills up as the new way settles in.', make: () => { const s = fresh(); s.guidance.wayOfLife.food = 0; for (let i = 0; i < 6; i++) night(s); return s; } },
  several: { words: 'Three changes at once, the most the panel ever has to show. On a small screen you scroll.', make: () => { const s = fresh(); s.guidance.wayOfLife.food = 0; for (let i = 0; i < 9; i++) night(s); s.guidance.wayOfLife.work = 2; for (let i = 0; i < 4; i++) night(s); s.guidance.wayOfLife.land = 0; return s; } },
  priority: { words: 'You have set Expansion to High. It is kept, but nothing happens yet, and the panel says so.', make: () => { const s = fresh(); s.guidance.focus.expansion = 'high'; s.said = 'expansion'; return s; } },
  later: { words: 'An example of a later version, where Expansion and Exploration count. Their marks are gone, and the others have their own.', make: () => fresh(['expansion', 'exploration']) },
};
let name = 'first', state = fresh(), dark = matchMedia('(prefers-color-scheme: dark)').matches;
function draw(): void {
  const theme = dark ? 'dark' : 'light'; document.documentElement.dataset.theme = theme;
  for (const [key, colour] of Object.entries(THEMES[theme])) $('stage').style.setProperty(`--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, colour);
  $('map').style.backgroundImage = `url(${MAPS[`camp-${theme}`]})`; $('now').setAttribute('src', MAPS[`phone-now-${theme}`]!); $('new').setAttribute('src', MAPS[`phone-new-${theme}`]!);
  const focused = document.activeElement as HTMLElement | null, again = focused?.dataset.life ? `[data-life=${focused.dataset.life}]` : focused?.dataset.focus ? `[data-focus=${focused.dataset.focus}][data-level=${focused.dataset.level}]` : undefined;
  const top = $('guidance').scrollTop; $('guidance').innerHTML = panel(state); $('guidance').scrollTop = top; if (again) document.querySelector<HTMLElement>(again)?.focus({ preventScroll: true });
  $('date').textContent = `Year ${Math.floor(state.day / 60) + 1} · ${['Spring', 'Summer', 'Autumn', 'Winter'][Math.floor(state.day / 15) % 4]} · day ${(state.day % 15) + 1}`; $('words').textContent = STATES[name]!.words;
  for (const b of all('[data-state]')) b.setAttribute('aria-pressed', String(b.dataset.state === name)); $('dark').setAttribute('aria-pressed', String(dark));
  for (const e of all('[data-life]')) e.onchange = () => { const area = e.dataset.life as LifeArea; state.guidance.wayOfLife[area] = Number((e as HTMLSelectElement).value) as LifeChoice; state.since.delete(area); (state.settled as Set<LifeArea>).delete(area); draw(); show(area); };
  for (const e of all('[data-focus]')) e.onclick = () => { const area = e.dataset.focus as FocusArea, level = e.dataset.level as FocusLevel, { focus } = state.guidance; if (focus[area] === level) return; if (level === 'high' && Object.values(focus).filter((l) => l === 'high').length >= 2) state.said = 'full'; else { focus[area] = level; state.said = area; } draw(); };
  more();
}
/** Brings the answer into view when it is below the panel's edge. */
function show(area: LifeArea): void { const box = $('guidance'), row = document.querySelector(`[data-life=${area}]`)!.parentElement!, answer = row.nextElementSibling?.classList.contains('answer') ? row.nextElementSibling : row, below = answer.getBoundingClientRect().bottom + 30 - box.getBoundingClientRect().bottom; if (below > 0) box.scrollTop += below; }
function more(): void { const e = $('guidance'); e.classList.toggle('below', e.scrollHeight - e.clientHeight - e.scrollTop > 6); }
$('guidance').addEventListener('scroll', more); addEventListener('resize', more);
function open(next: string): void { name = next; state = STATES[next]!.make(); $('guidance').scrollTop = 0; draw(); const last = [...all('.answer')].at(-1)?.previousElementSibling?.querySelector<HTMLElement>('[data-life]'); if (last) show(last.dataset.life as LifeArea); }
for (const b of all('[data-state]')) b.onclick = () => open(b.dataset.state!);
$('next').onclick = () => { night(state); draw(); }; $('dark').onclick = () => { dark = !dark; draw(); };
open('first'); void document.fonts.ready.then(more);
