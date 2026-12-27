// The page of report 043: one camp for each food setting, side by side. The camps are in camp.ts.
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json';
import type { Choice, Day } from './camp.ts';
import { Camp } from './camp.ts';

const $ = <T extends Element = HTMLElement>(id: string): T => document.getElementById(id) as unknown as T;
const data = loadGameData(gameData), YEARS = 6, LAST = YEARS * 60, SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const SETTINGS = [
  { id: 'eat_less', name: 'Each eats 0.4', note: 'The game starts with this one' },
  { id: 'eat_half', name: 'Each eats 0.5', note: 'A quarter more food for everyone' },
  { id: 'gather_more', name: 'Each eats 1, work brings 2.5 times', note: 'Larger numbers, the same balance' },
];
const choice: Choice = { plan: 1, foods: 1 };
let camps: Camp[] = [], timer: ReturnType<typeof setInterval> | undefined, at: number | undefined;

const W = 380, TOP = 20, H = 140, FOOT = 18, LEFT = 30, x = (day: number): number => LEFT + ((W - LEFT - 6) * day) / LAST;
const today = (): number => camps[0]!.days.length - 1;
const dateOf = (day: number): string => `Year ${Math.floor(day / 60) + 1} · ${SEASONS[Math.floor(day / 15) % 4]} · day ${(day % 15) + 1}`;
const winters = Array.from({ length: YEARS }, (_, y) => `<rect class="winter" x="${x(y * 60 + 45)}" y="${TOP}" width="${x(15) - x(0)}" height="${H - TOP}"/>`).join('');

/** One line over the six years. All three camps have the same scale. */
function chart(days: Day[], value: (day: Day) => number, title: string, top: number, ticks: number[], hungry = false): string {
  const y = (v: number): number => H - ((H - TOP) * Math.min(v, top)) / top;
  const line = days.map((d, i) => `${i ? 'L' : 'M'}${x(d.day).toFixed(1)} ${y(value(d)).toFixed(1)}`).join('');
  return `<h3>${title}</h3><svg viewBox="0 0 ${W} ${H + FOOT}" role="img" aria-label="${title}, over ${YEARS} years">${winters}<text class="w" x="${x(52.5)}" y="${TOP - 6}" text-anchor="middle">Winter</text>
    ${ticks.map((t) => `<line class="grid" x1="${LEFT}" x2="${W - 6}" y1="${y(t)}" y2="${y(t)}"/><text x="${LEFT - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join('')}
    ${Array.from({ length: YEARS }, (_, i) => `<text x="${x(i * 60 + 30)}" y="${H + 14}" text-anchor="middle">Year ${i + 1}</text>`).join('')}
    ${hungry ? days.filter((d) => d.hungry).map((d) => `<rect class="hungry" x="${x(d.day) - 0.6}" y="${H - 7}" width="1.6" height="7"/>`).join('') : ''}<path d="${line}"/>
    ${at !== undefined ? `<line class="cross" x1="${x(at)}" x2="${x(at)}" y1="${TOP}" y2="${H}"/>` : ''}<circle cx="${x(days[at ?? days.length - 1]!.day)}" cy="${y(value(days[at ?? days.length - 1]!))}" r="4"/></svg>`;
}

function draw(): void {
  const shown = at ?? today(), most = Math.max(20, ...camps.flatMap(({ days }) => days.map(({ people }) => people)));
  const top = Math.ceil(most / 20) * 20;
  $('date').textContent = dateOf(shown);
  $('camps').innerHTML = camps.map(({ days }, i) => {
    const d = days[shown]!, hungry = days.slice(0, shown + 1).filter((day) => day.hungry).length, { name, note } = SETTINGS[i]!;
    return `<section aria-label="${name}"><h2>${name}</h2><p class="soft">${note}</p><div class="now"><b>${Math.floor(d.people)}</b> people <span class="${d.hungry ? 'bad' : 'fed'}">${d.hungry ? '▲ Hungry' : '● Fed'}</span></div>
      <dl><div><dt>Food in store</dt><dd>${d.food.toFixed(d.food < 10 ? 1 : 0)} days</dd></div><div><dt>Houses</dt><dd>${d.houses}</dd></div><div><dt>Fetching food</dt><dd>${d.foodWorkers} of ${d.workers}</dd></div><div><dt>Hungry days so far</dt><dd>${hungry}</dd></div><div><dt>Fish left</dt><dd>${Math.round(d.fish)} of 400</dd></div></dl>
      ${chart(days, ({ people }) => people, 'People', top, [0, top / 2, top], true)}${chart(days, ({ food }) => food, 'Days of food in store', 20, [0, 10, 20])}</section>`;
  }).join('');
  $('years').innerHTML = `<tr><th>End of year</th>${SETTINGS.map(({ name }) => `<th>${name}</th>`).join('')}</tr>` + Array.from({ length: YEARS }, (_, y) => `<tr><td>${y + 1}</td>${camps.map(({ days }) => { const d = days[(y + 1) * 60]; return `<td>${d ? `${Math.floor(d.people)} people, ${days.slice(y * 60 + 1, (y + 1) * 60 + 1).filter((day) => day.hungry).length} hungry days` : 'not yet'}</td>`; }).join('')}</tr>`).join('');
  for (const group of ['plan', 'foods'] as const) document.querySelectorAll<HTMLElement>(`[data-${group}]`).forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset[group]! === choice[group])));
  $('play').textContent = timer ? 'Pause' : 'Play'; ($('play') as HTMLButtonElement).disabled = ($('year') as HTMLButtonElement).disabled = today() >= LAST;
}
const pass = (days: number): void => { for (let i = 0; i < days && today() < LAST; i++) camps.forEach((camp) => camp.next()); if (today() >= LAST) stop(); at = undefined; draw(); };
function stop(): void { clearInterval(timer); timer = undefined; }
function start(): void { stop(); at = undefined; camps = SETTINGS.map(({ id }) => new Camp(data, id, choice)); draw(); }
$('play').onclick = () => { if (timer) stop(); else timer = setInterval(() => pass(1), 60); draw(); };
$('year').onclick = () => pass(60); $('all').onclick = () => { start(); pass(LAST); }; $('again').onclick = start;
document.addEventListener('click', ({ target }) => { const b = (target as Element).closest<HTMLElement>('[data-plan],[data-foods]'); if (!b) return; if (b.dataset.plan) choice.plan = +b.dataset.plan; else choice.foods = +b.dataset.foods!; if (today() >= LAST) { start(); pass(LAST); } else draw(); });
$('camps').addEventListener('pointermove', (e) => { const svg = (e.target as Element).closest('svg'); if (!svg) return; const box = svg.getBoundingClientRect(), day = Math.round((((e.clientX - box.left) / box.width) * W - LEFT) / ((W - LEFT - 6) / LAST)); const to = Math.max(0, Math.min(today(), day)); if (to !== at) { at = to; draw(); } });
$('camps').addEventListener('pointerleave', () => { if (at !== undefined) { at = undefined; draw(); } });
Object.assign(globalThis, { alive: { Camp, data, pass } });
start();
