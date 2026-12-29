// The page of report 046: the same camp twice, by hand and with flint tools. The camps are in camp.ts.
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json';
import type { Choice, Day } from './camp.ts';
import { Camp, KINDS } from './camp.ts';

const $ = <T extends Element = HTMLElement>(id: string): T => document.getElementById(id) as unknown as T;
const data = loadGameData(gameData), YEARS = 3, LAST = YEARS * 60, SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const JOBS: [string, string][] = [['berries', 'Picking berries'], ['game', 'Hunting'], ['stone', 'Fetching stone'], ['craft', 'Making tools'], ['wood', 'Cutting wood']];
const choice: Choice = { people: 10, food: 'both', flint: 'now' };
let camps: Camp[] = [], timer: ReturnType<typeof setInterval> | undefined, at: number | undefined;

const W = 560, TOP = 20, H = 130, FOOT = 18, LEFT = 38, x = (day: number): number => LEFT + ((W - LEFT - 6) * day) / LAST;
const today = (): number => camps[0]!.days.length - 1;
const dateOf = (day: number): string => `Year ${Math.floor(day / 60) + 1} · ${SEASONS[Math.floor(day / 15) % 4]} · day ${(day % 15) + 1}`;
const winters = Array.from({ length: YEARS }, (_, y) => `<rect class="winter" x="${x(y * 60 + 45)}" y="${TOP}" width="${x(15) - x(0)}" height="${H - TOP}"/>`).join('');
const show = (n: number): string => n.toFixed(n < 10 ? 1 : 0);

/** One line over three years. Both camps have the same scale. */
function chart(days: Day[], value: (day: Day) => number, title: string, low: number, top: number, ticks: number[], step = false): string {
  const y = (v: number): number => H - ((H - TOP) * (Math.min(v, top) - low)) / (top - low), last = days[at ?? days.length - 1]!;
  const line = days.map((d, i) => `${i ? (step ? `H${x(d.day).toFixed(1)}V${y(value(d)).toFixed(1)}` : `L${x(d.day).toFixed(1)} ${y(value(d)).toFixed(1)}`) : `M${x(d.day).toFixed(1)} ${y(value(d)).toFixed(1)}`}`).join('');
  return `<h3>${title}</h3><svg viewBox="0 0 ${W} ${H + FOOT}" role="img" aria-label="${title}, over ${YEARS} years">${winters}<text class="w" x="${x(52.5)}" y="${TOP - 6}" text-anchor="middle">Winter</text>
    ${ticks.map((t) => `<line class="grid" x1="${LEFT}" x2="${W - 6}" y1="${y(t)}" y2="${y(t)}"/><text x="${LEFT - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join('')}
    ${Array.from({ length: YEARS }, (_, i) => `<text x="${x(i * 60 + 30)}" y="${H + 14}" text-anchor="middle">Year ${i + 1}</text>`).join('')}<path d="${line}"/>
    ${at !== undefined ? `<line class="cross" x1="${x(at)}" x2="${x(at)}" y1="${TOP}" y2="${H}"/>` : ''}<circle cx="${x(last.day)}" cy="${y(value(last))}" r="4"/></svg>`;
}

function draw(): void {
  const shown = at ?? today(), most = Math.max(20, ...camps.flatMap(({ days }) => days.map(({ wood }) => wood))), unit = 10 ** Math.floor(Math.log10(most)), top = Math.ceil(most / unit) * unit;
  const [hand, tool] = camps.map(({ days }) => days[shown]!) as [Day, Day], more = tool.wood - hand.wood;
  $('date').textContent = dateOf(shown);
  $('says').textContent = shown === 0 ? 'Both camps begin with food for 15 days and nothing else. Press Play.'
    : Math.abs(more) < 0.05 ? 'Both have cut as much wood so far.'
    : `With tools they have cut ${show(Math.abs(more))} ${more > 0 ? 'more' : 'less'} wood${hand.wood > 0 ? ` (${more > 0 ? '+' : '−'}${Math.round((Math.abs(more) / hand.wood) * 100)}%)` : ''}, after what the tools themselves cost.`;
  $('camps').innerHTML = camps.map(({ days }, i) => {
    const d = days[shown]!, total = Object.values(d.jobs).reduce((a, b) => a + b, 0);
    const row = (name: string, text: string): string => `<div><dt>${name}</dt><dd>${text}</dd></div>`;
    return `<section aria-label="${i ? 'With flint tools' : 'By hand'}"><h2>${i ? 'With flint tools' : 'By hand'}</h2><div class="now"><b>×${d.rate}</b> work rate <span class="${i && d.rate === 1 && shown ? 'bad' : 'fed'}">${i ? (d.rate > 1 ? '● Tools for ' + (d.rate >= KINDS[choice.flint]!.faster ? 'everyone' : 'some') : shown ? '▲ No tools' : '') : ''}</span></div>
      <div class="cols"><dl>${JOBS.map(([id, name]) => row(name, `<i style="--n:${d.jobs[id] ?? 0};--of:${Math.max(total, 1)}"></i>${d.jobs[id] ?? 0}`)).join('')}</dl>
      <dl>${row('Food in store', `${show(d.food)} days`)}${row('Hides', show(d.hides))}${row('Flint tools in store', show(d.tools))}${row('Forest left', `${Math.round(d.forest)} of 1000`)}${row('Game left', `${Math.round(d.herd)} of 400`)}</dl></div>
      ${chart(days, ({ wood }) => wood, 'Wood cut and kept', 0, top, [0, top / 2, top])}${chart(days, ({ rate }) => rate, 'Work rate', 0.9, 1.6, [1, 1.25, 1.5], true)}</section>`;
  }).join('');
  $('years').innerHTML = `<tr><th>Wood cut in</th><th>By hand</th><th>With flint tools</th><th>More</th></tr>` + Array.from({ length: YEARS }, (_, y) => { const got = camps.map(({ days }) => (days[(y + 1) * 60] ? days[(y + 1) * 60]!.wood - days[y * 60]!.wood : undefined)); return `<tr><td>Year ${y + 1}</td>${got.map((n) => `<td>${n === undefined ? 'not yet' : show(n)}</td>`).join('')}<td>${got[0] ? `${Math.round((got[1]! / got[0] - 1) * 100)}%` : ''}</td></tr>`; }).join('');
  for (const group of ['people', 'food', 'flint'] as const) document.querySelectorAll<HTMLElement>(`[data-${group}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[group] === String(choice[group]))));
  $('stop').textContent = camps[1]!.makesTools ? 'Stop making tools' : 'Make tools again';
  $('play').textContent = timer ? 'Pause' : 'Play'; for (const id of ['play', 'year', 'stop']) $<HTMLButtonElement>(id).disabled = today() >= LAST;
}
const pass = (days: number): void => { for (let i = 0; i < days && today() < LAST; i++) camps.forEach((camp) => camp.next()); if (today() >= LAST) stop(); at = undefined; draw(); };
function stop(): void { clearInterval(timer); timer = undefined; }
function start(): void { stop(); at = undefined; camps = [false, true].map((tools) => new Camp(data, { ...choice }, tools)); draw(); }
$('play').onclick = () => { if (timer) stop(); else timer = setInterval(() => pass(1), 90); draw(); };
$('year').onclick = () => pass(60); $('all').onclick = () => { start(); pass(LAST); }; $('again').onclick = start;
$('stop').onclick = () => { camps[1]!.makesTools = !camps[1]!.makesTools; draw(); };
document.addEventListener('click', ({ target }) => {
  const b = (target as Element).closest<HTMLElement>('[data-people],[data-food],[data-flint]'); if (!b) return;
  const { people, food, flint } = b.dataset, days = today();
  if (people) choice.people = +people; if (food) choice.food = food as Choice['food']; if (flint) choice.flint = flint;
  start(); pass(days);
});
$('camps').addEventListener('pointermove', (e) => { const svg = (e.target as Element).closest('svg'); if (!svg) return; const box = svg.getBoundingClientRect(), day = Math.round((((e.clientX - box.left) / box.width) * W - LEFT) / ((W - LEFT - 6) / LAST)); const to = Math.max(0, Math.min(today(), day)); if (to !== at) { at = to; draw(); } });
$('camps').addEventListener('pointerleave', () => { if (at !== undefined) { at = undefined; draw(); } });
Object.assign(globalThis, { alive: { Camp, data, pass } });
start();
