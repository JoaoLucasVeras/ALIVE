// The mockup's page: the advisors' panel over a picture of the game, with the guidance panel of report 057 above it.
import { startingGuidance } from '../../../../game/packages/sim/src/index.ts';
import { habitsOf } from '../../../../game/packages/sim/src/ai/way-of-life.ts';
import { THEMES } from '../../../../game/apps/client/src/theme.ts';
import { panel as guidancePanel } from '../../057-guidance-panel/mockup/panel.ts';
import { panel } from './panel.ts';
import { DAYS } from './states.ts';

declare const MAPS: Record<string, string>;
const $ = (id: string): HTMLElement => document.getElementById(id)!, all = (what: string) => document.querySelectorAll<HTMLElement>(what);
/** Where the fire of the camp is in the picture of the map. */
const CAMP = { x: 950, y: 576 }, AWAY = { x: 190, y: 120 };
const small = matchMedia('(max-width: 860px), (max-height: 720px)'), guidance = startingGuidance();
let name = 'normal', dark = matchMedia('(prefers-color-scheme: dark)').matches, open = !small.matches, there = false;

/** Puts the camp in the middle, or a little out of it until somebody clicks. */
function moveMap(): void {
  const { clientWidth: width, clientHeight: height } = $('stage'), off = there ? { x: 0, y: 0 } : width < 700 ? { x: 110, y: -130 } : AWAY;
  $('map').style.transform = `translate(${width / 2 - CAMP.x + off.x}px, ${height * (width < 700 ? 0.42 : 0.5) - CAMP.y + off.y}px)`;
}
function draw(focus?: string): void {
  const theme = dark ? 'dark' : 'light', day = DAYS[name]!; document.documentElement.dataset.theme = theme;
  for (const [key, colour] of Object.entries(THEMES[theme])) $('stage').style.setProperty(`--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, colour);
  $('map').style.backgroundImage = `url(${MAPS[`${day.season}-${theme}`]})`; $('date').textContent = day.date; $('words').textContent = day.words;
  $('advisors').innerHTML = panel({ ...day.shown, open });
  for (const b of all('[data-state]')) b.setAttribute('aria-pressed', String(b.dataset.state === name)); $('dark').setAttribute('aria-pressed', String(dark));
  $('fold').onclick = () => { open = !open; draw('fold'); };
  // The made-up places of the later version are not in the picture.
  for (const b of all('[data-place]')) b.onclick = () => { if (name === 'later' && !b.title.includes('Ashvale')) { $('words').textContent = 'In the game the map would go there now. This example place is not in the picture.'; return; } there = true; moveMap(); };
  if (focus) $(focus).focus();
  const feed = document.querySelector('.feed')!, more = () => feed.classList.toggle('below', feed.scrollHeight - feed.clientHeight - feed.scrollTop > 6); feed.addEventListener('scroll', more); more(); moveMap();
}
function show(next: string): void { name = next; there = false; draw(); }
const edge = (): void => { const e = $('guidance'); e.classList.toggle('below', e.scrollHeight - e.clientHeight - e.scrollTop > 6); };
$('guidance').addEventListener('scroll', edge); new ResizeObserver(edge).observe($('guidance'));
// The guidance panel ends where the advisors begin, however much they have to say.
new ResizeObserver(() => { $('panels').style.setProperty('--advisors', `${$('advisors').offsetHeight}px`); }).observe($('advisors'));
new ResizeObserver(moveMap).observe($('stage'));
$('guidance').innerHTML = guidancePanel({ guidance, habits: habitsOf(guidance.wayOfLife), settled: new Set(), counts: new Set() }); for (const e of $('guidance').querySelectorAll('button,select')) e.setAttribute('disabled', '');
$('orders').onclick = () => $('orders').setAttribute('aria-expanded', String($('guidance').classList.toggle('open')));
for (const b of all('[data-state]')) b.onclick = () => show(b.dataset.state!);
$('dark').onclick = () => { dark = !dark; draw(); }; small.addEventListener('change', () => { open = !small.matches; draw(); });
draw(); void document.fonts.ready.then(() => draw());
