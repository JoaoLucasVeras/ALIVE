// The mockup's page: one panel over the game's map, for seven places.
import { THEMES } from '../../../../game/apps/client/src/theme.ts';
import type { Shown } from './panel.ts';
import { panel, rival } from './panel.ts';
import type { Shot } from './states.ts';

declare const SHOTS: Record<string, Shot>;
declare const MAPS: Record<string, string>;
const $ = (id: string): HTMLElement => document.getElementById(id)!;
const first = { title: 'first home' };
const PLACES: Record<string, { map: string; words: string; shown?: Shown }> = {
  village: { map: 'village', words: 'A large place with workshops. Everything the panel can show is here.', shown: { shot: SHOTS.village!, village: true, ...first } },
  almost: { map: 'village', words: 'More than 50 people and a storehouse. Only food for a season is missing before it is a village.', shown: { shot: SHOTS.almost!, ...first } },
  waiting: { map: 'camp', words: 'The second camp. Its next building cannot begin without wood.', shown: { shot: SHOTS.waiting! } },
  camp: { map: 'camp', words: 'A small camp building its first house.', shown: { shot: SHOTS.camp!, ...first } },
  hungry: { map: 'winter', words: 'A camp that saved too little for winter.', shown: { shot: SHOTS.hungry!, ...first } },
  today: { map: 'camp', words: 'What your game shows at first: nobody works and nothing is stored until the AI gives them work (item 55).', shown: { shot: SHOTS.today!, ...first } },
  rival: { map: 'village', words: 'A place of another people. They come with version 0.6.' },
};
let place = 'village', dark = matchMedia('(prefers-color-scheme: dark)').matches;
const date = (day: number): string => `Year ${Math.floor(day / 60) + 1} · ${['Spring', 'Summer', 'Autumn', 'Winter'][Math.floor(day / 15) % 4]} · day ${(day % 15) + 1}`;
function draw(): void {
  const { map, words, shown } = PLACES[place]!, theme = dark ? 'dark' : 'light', now = THEMES[theme];
  document.documentElement.dataset.theme = theme; for (const [name, colour] of Object.entries(now)) $('stage').style.setProperty(`--${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, colour);
  $('map').style.backgroundImage = `url(${MAPS[`${map}-${theme}`]})`; $('settlement').innerHTML = shown ? panel(shown) : rival(); $('settlement').scrollTop = 0; $('words').textContent = words; $('date').textContent = shown ? date(shown.shot.day) : '';
  for (const b of document.querySelectorAll<HTMLElement>('[data-place]')) b.setAttribute('aria-pressed', String(b.dataset.place === place)); $('dark').setAttribute('aria-pressed', String(dark)); more();
}
/** Shows that there is more below. */
function more(): void { const e = $('settlement'); e.classList.toggle('below', e.scrollHeight - e.clientHeight - e.scrollTop > 6); }
$('settlement').addEventListener('scroll', more); addEventListener('resize', more);
for (const b of document.querySelectorAll<HTMLElement>('[data-place]')) b.onclick = () => { place = b.dataset.place!; draw(); };
$('dark').onclick = () => { dark = !dark; draw(); };
draw(); void document.fonts.ready.then(more);
