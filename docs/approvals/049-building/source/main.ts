// The page of report 049: one village that builds as it grows. The village is in village.ts.
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json';
import type { Choice, Day } from './village.ts';
import { Village } from './village.ts';

const $ = <T extends Element = HTMLElement>(id: string): T => document.getElementById(id) as unknown as T;
const data = loadGameData(gameData), YEARS = 6, LAST = YEARS * 60, SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const JOBS: [string, string][] = [['berries', 'Picking berries'], ['game', 'Hunting'], ['wood', 'Cutting wood'], ['build', 'Building'], ['learn', 'Learning']];
const choice: Choice = { houses: true, builders: 5 };
let village: Village, timer: ReturnType<typeof setInterval> | undefined, at: number | undefined;

const nameOf = (id: string): string => ([...data.resources, ...data.goods, ...data.buildings].find((row) => row.id === id)!.name).toLowerCase(), priceOf = (id: string): number => data.buildings.find((row) => row.id === id)!.costs[0]!.materials[0]!.qty / 1000, daysOf = (id: string): number => data.buildings.find((row) => row.id === id)!.days / 1000;
const up = (text: string): string => text[0]!.toUpperCase() + text.slice(1), show = (n: number): string => String(+n.toFixed(1)), today = (): number => village.days.length - 1;
const W = 560, TOP = 20, H = 150, LEFT = 34, RIGHT = 6, x = (day: number): number => LEFT + ((W - LEFT - RIGHT) * day) / LAST;
const dateOf = (day: number): string => `Year ${Math.floor(day / 60) + 1} · ${SEASONS[Math.floor(day / 15) % 4]} · day ${(day % 15) + 1}`;

function says(d: Day): [string, string] {
  if (d.day === 0) return ['', 'Ten people in their tents. Press Play.'];
  const first = d.sites[0], busy = d.sites.filter(({ work }) => work > 0);
  if (d.hungry) return ['bad', 'There is not enough to eat today.'];
  if (busy.length) return ['ok', `Building ${busy.map(({ building }) => `a ${nameOf(building)}`).join(' and ')}.`];
  if (first) return [d.people >= d.room - 0.01 ? 'bad' : '', `${d.people >= d.room - 0.01 ? 'Every home is full. ' : ''}The next ${nameOf(first.building)} waits for ${d.wood < priceOf(first.building) ? 'wood' : 'builders'}.`];
  return d.people >= d.room - 0.01 ? ['bad', 'Every home is full, so nobody is born.'] : ['', 'There is room for more people.'];
}
function chart(title: string, lines: { cls: string; value: (d: Day) => number; step?: boolean }[]): string {
  const { days } = village, highest = Math.max(10, ...days.flatMap((d) => lines.map(({ value }) => value(d)))), unit = [5, 10, 20, 50, 100].find((n) => highest / n <= 4) ?? 200, top = Math.ceil(highest / unit) * unit, y = (v: number): number => H - ((H - TOP) * v) / top;
  return `<svg viewBox="0 0 ${W} ${H + 20}" role="img" aria-label="${title}">${Array.from({ length: YEARS }, (_, n) => `<rect class="winter" x="${x(n * 60 + 45)}" y="${TOP}" width="${x(15) - x(0)}" height="${H - TOP}"/><text x="${x(n * 60 + 30)}" y="${H + 16}" text-anchor="middle">Year ${n + 1}</text>`).join('')}
    ${Array.from({ length: top / unit + 1 }, (_, i) => i * unit).map((t) => `<line class="grid" x1="${LEFT}" x2="${W - RIGHT}" y1="${y(t)}" y2="${y(t)}"/><text x="${LEFT - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join('')}
    ${lines.map(({ cls, value, step }) => `<path class="${cls}" d="${days.map((d, i) => { const [px, py] = [x(d.day).toFixed(1), y(value(d)).toFixed(1)]; return i === 0 ? `M${px} ${py}` : step ? `H${px}V${py}` : `L${px} ${py}`; }).join('')}"/>`).join('')}
    ${at !== undefined ? `<line class="cross" x1="${x(at)}" x2="${x(at)}" y1="${TOP}" y2="${H}"/>` : ''}</svg>`;
}
function home(kind: string, places: number, people: number): string {
  return `<div class="home ${kind}" role="img" aria-label="${kind === 'tents' ? 'The tents' : 'A house'}: ${people} of ${places} places taken"><div>${Array.from({ length: places }, (_, i) => `<i class="${i < people ? 'in' : ''}"></i>`).join('')}</div></div>`;
}
function draw(): void {
  const d = village.days[at ?? today()]!, [tone, words] = says(d), houses = d.buildings.filter((id) => id === 'house').length;
  $('date').textContent = dateOf(d.day); $('says').textContent = `${tone === 'bad' ? '▲ ' : ''}${words}`; $('says').className = tone;
  let people = Math.floor(d.people); const live = (places: number): number => { const n = Math.min(places, people); people -= n; return n; };
  $('count').textContent = `${Math.floor(d.people)} people, room for ${d.room}`;
  $('homes').innerHTML = home('tents', 10, live(10)) + Array.from({ length: houses }, () => home('house', 5, live(5))).join('');
  $('others').innerHTML = d.buildings.filter((id) => id !== 'house').map((id) => `<span>${up(nameOf(id))}</span>`).join('');
  $('sites').innerHTML = d.sites.map(({ building, work, stopped }) => {
    const whole = daysOf(building), state = work > 0 ? `${show(work / 1000)} of ${whole} days of work` : stopped?.why === 'materials' ? `▲ Too little ${stopped.missing.map((ids) => ids.map(nameOf).join(' or ')).join(' and ')}` : 'Not begun';
    return `<li><b>${up(nameOf(building))}</b><i style="--w:${work / 10 / whole}%"></i><span class="${stopped ? 'bad' : ''}">${state}</span></li>`;
  }).join('') || '<li class="none">Nothing</li>';
  const total = Math.max(1, Object.values(d.jobs).reduce((a, b) => a + b, 0));
  $('jobs').innerHTML = JOBS.map(([id, name]) => `<div><dt>${name}</dt><dd><i style="--n:${d.jobs[id] ?? 0};--of:${total}"></i><b>${d.jobs[id] ?? 0}</b></dd></div>`).join('') + `<div><dt>Wood in store</dt><dd>${show(d.wood)} of ${d.holds}</dd></div><div><dt>Food in store</dt><dd>${show(d.food)} days</dd></div>`;
  $('charts').innerHTML = `<div><h3>People and homes</h3>${chart('People, and the room in their homes', [{ cls: 'room', value: (o) => o.room, step: true }, { cls: 'people', value: (o) => o.people }])}<p class="key"><i class="k1"></i>People <i class="k2"></i>Room in tents and houses</p></div><div><h3>Wood in store</h3>${chart('Wood in store', [{ cls: 'wood', value: (o) => o.wood }])}<p class="key"><i class="k3"></i>Wood. It drops when a building begins</p></div>`;
  $('n').textContent = String(choice.builders); $<HTMLButtonElement>('less').disabled = choice.builders === 1; $<HTMLButtonElement>('more').disabled = choice.builders === 10;
  document.querySelectorAll<HTMLElement>('[data-houses]').forEach((e) => e.setAttribute('aria-pressed', String(choice.houses === (e.dataset.houses === 'yes'))));
  const over = today() >= LAST; $('play').textContent = timer ? 'Pause' : 'Play'; for (const b of document.querySelectorAll<HTMLButtonElement>('#play,#day,#season,#all,[data-add]')) b.disabled = over;
  const live2 = village.days.at(-1)!; document.querySelectorAll<HTMLButtonElement>('[data-add]').forEach((b) => { b.disabled ||= live2.sites.some(({ building, work }) => work === 0 && building === b.dataset.add); });
}
const pass = (days: number): void => { for (let i = 0; i < days && today() < LAST; i++) village.next(); if (today() >= LAST) stop(); at = undefined; draw(); };
function stop(): void { clearInterval(timer); timer = undefined; }
function start(): void { stop(); at = undefined; village = new Village(data, choice); draw(); }
$('play').onclick = () => { if (timer) stop(); else timer = setInterval(() => pass(1), 120); draw(); };
$('day').onclick = () => pass(1); $('season').onclick = () => pass(15); $('all').onclick = () => { stop(); pass(LAST); }; $('again').onclick = start;
$('less').onclick = () => { choice.builders--; draw(); }; $('more').onclick = () => { choice.builders++; draw(); };
document.addEventListener('click', ({ target }) => {
  const b = (target as Element).closest<HTMLElement>('[data-add],[data-houses]'); if (!b) return;
  if (b.dataset.add) { at = undefined; village.want(b.dataset.add); } else choice.houses = b.dataset.houses === 'yes'; draw();
});
$('charts').addEventListener('pointermove', (e) => { const svg = (e.target as Element).closest('svg'); if (!svg) return; const box = svg.getBoundingClientRect(), to = Math.max(0, Math.min(today(), Math.round(((((e.clientX - box.left) / box.width) * W - LEFT) / (W - LEFT - RIGHT)) * LAST))); if (to !== at) { at = to; draw(); } });
$('charts').addEventListener('pointerleave', () => { if (at !== undefined) { at = undefined; draw(); } });
Object.assign(globalThis, { alive: { Village, data, pass } });
start();
