// The page of report 047: two camps with a road between them that can be cut. The camps are in land.ts.
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json';
import type { Choice, Day, StoreDay } from './land.ts';
import { GOODS, Land, PLACES } from './land.ts';

const $ = <T extends Element = HTMLElement>(id: string): T => document.getElementById(id) as unknown as T;
const data = loadGameData(gameData), YEARS = 3, LAST = YEARS * 60, SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const NAMES: Record<string, string> = { berries: 'Berries', game: 'Game', wood: 'Wood', stone: 'Stone', hides: 'Hides' }, WORK: Record<string, string> = { berries: 'pick berries', game: 'hunt', wood: 'cut wood', stone: 'fetch stone', idle: 'have nothing to do' };
const choice: Choice = { keeps: 50, road: false, houses: [false, false], baskets: false, pottery: false };
let land: Land, timer: ReturnType<typeof setInterval> | undefined, at: number | undefined;

const W = 560, TOP = 20, H = 140, LEFT = 30, x = (day: number): number => LEFT + ((W - LEFT - 8) * day) / LAST;
const today = (): number => land.days.length - 1, show = (n: number): string => String(+n.toFixed(n < 10 ? 1 : 0));
const dateOf = (day: number): string => `Year ${Math.floor(day / 60) + 1} · ${SEASONS[Math.floor(day / 15) % 4]} · day ${(day % 15) + 1}`;
const storeOf = (day: Day, place: number): StoreDay => day.stores.find(({ places }) => places.includes(place))!;

function chart(title: string, key: string, lines: [string, (day: Day) => number][], top: number, ticks: number[], extra = ''): string {
  const y = (v: number): number => H - ((H - TOP) * Math.min(v, top)) / top, shown = land.days[at ?? today()]!;
  return `<div><h3>${title}</h3><div class="key">${key}</div><svg viewBox="0 0 ${W} ${H + 40}" role="img" aria-label="${title}">${Array.from({ length: YEARS }, (_, i) => `<rect class="winter" x="${x(i * 60 + 45)}" y="${TOP}" width="${x(15) - x(0)}" height="${H - TOP}"/><text x="${x(i * 60 + 52.5)}" y="${TOP - 6}" text-anchor="middle">Winter</text><text x="${x(i * 60 + 30)}" y="${H + 34}" text-anchor="middle">Year ${i + 1}</text>`).join('')}
    ${ticks.map((t) => `<line class="grid" x1="${LEFT}" x2="${W - 8}" y1="${y(t)}" y2="${y(t)}"/><text x="${LEFT - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join('')}
    ${lines.map(([style, value]) => `<path class="l ${style}" d="${land.days.map((d, i) => `${i ? 'L' : 'M'}${x(d.day).toFixed(1)} ${y(value(d)).toFixed(1)}`).join('')}"/>`).join('')}${extra}
    ${at !== undefined ? `<line class="cross" x1="${x(at)}" x2="${x(at)}" y1="${TOP}" y2="${H}"/>` : ''}${lines.map(([style, value]) => `<circle cx="${x(shown.day)}" cy="${y(value(shown))}" r="4" fill="var(--${style === 'A' ? 'a' : style === 'B' ? 'b' : 'ink'})"/>`).join('')}</svg></div>`;
}

function draw(): void {
  const d = land.days[at ?? today()]!, joined = d.stores.length === 1, blocks = (y: number, style: string, when: (d: Day) => boolean): string => land.days.slice(1).filter(when).map(({ day }) => `<rect class="${style}" x="${x(day - 1).toFixed(1)}" y="${y}" width="${(x(1) - x(0) + 0.3).toFixed(2)}" height="6"/>`).join('');
  $('date').textContent = dateOf(d.day);
  $('says').textContent = d.hungry.some(Boolean) ? `${d.hungry.every(Boolean) ? 'Both camps are' : `The ${PLACES[d.hungry[0] ? 0 : 1].name.toLowerCase()} is`} hungry.` : d.lost > 0.05 ? `${show(d.lost)} goods did not fit, and are lost.` : d.spoilt > 0 ? `${show(d.spoilt)} food went bad today. The people ate ${show(d.people.reduce((a, b) => a + b, 0) * 0.4)}.` : 'Both camps begin with food for ten days. Press Play.';
  PLACES.forEach(({ name }, i) => {
    const jobs = Object.entries(d.jobs[i]!).map(([id, n]) => `${n} ${WORK[id]}`).join(', ');
    $(`p${i}`).innerHTML = `<h2>${name} <span class="${d.hungry[i] ? 'bad' : 'ok'}">${d.hungry[i] ? '▲ Hungry' : '● Fed'}</span></h2><p>${show(d.people[i]!)} people. ${i ? 'Game and stone.' : 'Berries, game and wood.'}</p><p>${jobs || 'Work starts tomorrow'}</p>`;
  });
  $('way').className = choice.road ? 'on' : ''; $('road').textContent = choice.road ? 'Cut the road' : 'Build the road';
  $('stores').innerHTML = d.stores.map((s) => `<section class="${joined ? 'both' : ''}"><h2>${joined ? 'One store for both' : `Store of the ${PLACES[s.places[0]!]!.name.toLowerCase()}`}</h2><div class="sub">Food for ${show(s.days)} days. Room for ${s.foodRoom === s.room ? `${show(s.room)} of each good` : `${show(s.foodRoom)} of each food and ${show(s.room)} of each other good`}.</div>
    ${GOODS.map((id) => { const room = id === 'berries' || id === 'game' ? s.foodRoom : s.room, n = s.goods[id]!; return `<div class="good">${NAMES[id]}<i style="--w:${(100 * n) / room}%"></i><span>${show(n)} of ${show(room)}</span></div>`; }).join('')}</section>`).join('');
  $('charts').innerHTML = chart('Days of food in store', '<span><i style="--k:var(--a)"></i>Valley camp</span><span><i style="--k:var(--b);border-top-style:dashed"></i>Hill camp</span><span><i style="--k:var(--road)"></i>Joined by road</span><span><i style="--k:var(--amber)"></i>▲ Somebody is hungry</span>', [['A', (o) => storeOf(o, 0).days], ['B', (o) => storeOf(o, 1).days]], 20, [0, 10, 20], blocks(H + 4, 'joined', (o) => o.stores.length === 1) + blocks(H + 12, 'hungry', (o) => o.hungry.some(Boolean)))
    + chart('Food that went bad each day, both camps', `<span>Today ${show(d.spoilt)}. In all ${show(land.days.slice(0, d.day + 1).reduce((n, o) => n + o.spoilt, 0))}</span>`, [['S', (o) => o.spoilt]], 6, [0, 3, 6]);
  $('years').innerHTML = '<tr><th></th><th>Food that went bad</th><th>Food eaten if nobody is hungry</th><th>Hungry days, valley</th><th>Hungry days, hills</th></tr>' + Array.from({ length: YEARS }, (_, y) => { const days = land.days.slice(y * 60 + 1, y * 60 + 61), n = (f: (o: Day) => number): number => days.reduce((a, o) => a + f(o), 0); return `<tr><td>Year ${y + 1}</td>${days.length < 60 ? '<td>not yet</td><td></td><td></td><td></td>' : `<td>${Math.round(n((o) => o.spoilt))}</td><td>${Math.round(n((o) => (o.people[0]! + o.people[1]!) * 0.4))}</td><td>${n((o) => +o.hungry[0]!)}</td><td>${n((o) => +o.hungry[1]!)}</td>`}</tr>`; }).join('');
  const press = (key: string, on: (value: string) => boolean): void => document.querySelectorAll<HTMLElement>(`[data-${key}]`).forEach((b) => b.setAttribute('aria-pressed', String(on(b.dataset[key]!))));
  press('house', (v) => choice.houses[+v]!); press('knows', (v) => choice[v as 'baskets' | 'pottery']); press('keeps', (v) => choice.keeps === +v);
  $('play').textContent = timer ? 'Pause' : 'Play'; for (const id of ['play', 'season', 'road']) $<HTMLButtonElement>(id).disabled = today() >= LAST;
  document.querySelectorAll<HTMLButtonElement>('[data-house],[data-knows]').forEach((b) => { b.disabled = today() >= LAST; });
}
const pass = (days: number): void => { for (let i = 0; i < days && today() < LAST; i++) land.next(); if (today() >= LAST) stop(); at = undefined; draw(); };
function stop(): void { clearInterval(timer); timer = undefined; }
function start(): void { stop(); at = undefined; land = new Land(data, choice); draw(); }
/** A choice counts from the next day, so that day passes at once. */
const changed = (): void => { land.choose(choice); pass(1); };
$('road').onclick = () => { choice.road = !choice.road; changed(); };
$('play').onclick = () => { if (timer) stop(); else timer = setInterval(() => pass(1), 130); draw(); };
$('season').onclick = () => pass(15); $('all').onclick = () => { start(); pass(LAST); }; $('again').onclick = start;
document.addEventListener('click', ({ target }) => {
  const b = (target as Element).closest<HTMLElement>('[data-house],[data-knows],[data-keeps]'); if (!b) return;
  const { house, knows, keeps } = b.dataset;
  if (keeps) { choice.keeps = +keeps; start(); return; }
  if (house) choice.houses[+house as 0 | 1] = !choice.houses[+house as 0 | 1]; else choice[knows as 'baskets' | 'pottery'] = !choice[knows as 'baskets' | 'pottery'];
  changed();
});
$('charts').addEventListener('pointermove', (e) => { const svg = (e.target as Element).closest('svg'); if (!svg) return; const box = svg.getBoundingClientRect(), to = Math.max(0, Math.min(today(), Math.round((((e.clientX - box.left) / box.width) * W - LEFT) / ((W - LEFT - 8) / LAST)))); if (to !== at) { at = to; draw(); } });
$('charts').addEventListener('pointerleave', () => { if (at !== undefined) { at = undefined; draw(); } });
Object.assign(globalThis, { alive: { Land, data, pass } });
start();
