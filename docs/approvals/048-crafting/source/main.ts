// The page of report 048: one workshop to staff, to supply and to let run short. The workshop is in shop.ts.
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json';
import type { Choice, Day } from './shop.ts';
import { offered, Shop } from './shop.ts';

const $ = <T extends Element = HTMLElement>(id: string): T => document.getElementById(id) as unknown as T;
const data = loadGameData(gameData), LAST = 60, recipes = offered(data);
const choice: Choice = { recipe: 'flint_tools', people: 5, buildings: 1, places: 5, tools: 1, supply: 1 }, MOST = { people: 20, buildings: 4, supply: 20 };
let shop: Shop, timer: ReturnType<typeof setInterval> | undefined, at: number | undefined;

const nameOf = (id: string): string => ([...data.resources, ...data.goods].find((row) => row.id === id)!.name).toLowerCase(), either = (ids: string[]): string => ids.map(nameOf).join(' or ');
const building = (): string => data.buildings.find(({ id }) => id === shop.recipe.building)!.name.split(',')[0]!.toLowerCase();
const show = (n: number): string => String(+n.toFixed(2)), people = (n: number): string => (n === 1 ? '1 person' : `${n} people`), today = (): number => shop.days.length - 1;
const W = 560, TOP = 14, H = 130, LEFT = 34, wide = (W - LEFT - 6) / LAST, x = (day: number): number => LEFT + wide * day;

function says(d: Day): [string, string] {
  if (d.day === 0) return ['', 'Materials for 8 batches are in store. Press Play.'];
  const { stopped: s } = d; if (!choice.people && !s) return ['', 'Nobody works here.'];
  if (!s) return ['ok', 'Everybody worked all day.'];
  if (s.why === 'materials') return ['bad', `Ran out of ${s.missing.map(either).join(' and ')}. ${show(d.made)} made today.`];
  if (s.why === 'full') return ['bad', `The store has no room for more ${nameOf(shop.recipe.makes)}.`];
  return ['bad', choice.buildings ? `${people(d.outside)} found no place in the ${building()}.` : `There is no ${building()} to work in.`];
}
function chart(title: string, value: (d: Day) => number, bars: boolean): string {
  const highest = Math.max(1, ...shop.days.map(value)), unit = [1, 2, 5, 10, 20, 50, 100].find((n) => highest / n <= 4) ?? 200, top = Math.ceil(highest / unit) * unit, y = (v: number): number => H - ((H - TOP) * v) / top, d = shop.days[at ?? today()]!;
  const ticks = Array.from({ length: top / unit + 1 }, (_, i) => i * unit);
  return `<div><h3>${title}</h3><svg viewBox="0 0 ${W} ${H + 36}" role="img" aria-label="${title}">${ticks.map((t) => `<line class="grid" x1="${LEFT}" x2="${W - 6}" y1="${y(t)}" y2="${y(t)}"/><text x="${LEFT - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join('')}
    ${[1, 15, 30, 45, 60].map((n) => `<text x="${x(n === 1 ? 0 : n === 60 ? 60 : n - 0.5)}" y="${H + 30}" text-anchor="${n === 60 ? 'end' : n === 1 ? 'start' : 'middle'}">Day ${n}</text>`).join('')}
    ${bars ? shop.days.slice(1).filter((o) => value(o) > 0).map((o) => `<rect class="bar" x="${(x(o.day - 1) + 1).toFixed(1)}" y="${y(value(o)).toFixed(1)}" width="${(wide - 2).toFixed(1)}" height="${(H - y(value(o))).toFixed(1)}"/>`).join('') : `<path class="l" d="${shop.days.map((o, i) => `${i ? 'L' : 'M'}${x(o.day).toFixed(1)} ${y(value(o)).toFixed(1)}`).join('')}"/>`}
    ${shop.days.filter((o) => o.stopped).map((o) => `<rect class="stop" x="${x(o.day - 1).toFixed(1)}" y="${H + 5}" width="${(wide + 0.3).toFixed(1)}" height="7"/>`).join('')}
    ${at !== undefined ? `<line class="cross" x1="${x(d.day - (bars ? 0.5 : 0))}" x2="${x(d.day - (bars ? 0.5 : 0))}" y1="${TOP}" y2="${H}"/>` : ''}</svg></div>`;
}
function draw(): void {
  const d = shop.days[at ?? today()]!, { recipe } = shop, [tone, words] = says(d), good = nameOf(recipe.makes), b = building();
  $('date').textContent = `Day ${d.day} of ${LAST}`; $('says').textContent = `${tone === 'bad' ? '▲ ' : ''}${words}`; $('says').className = tone;
  let sitting = d.inside;
  $('huts').innerHTML = Array.from({ length: choice.buildings }, () => { const here = Math.min(choice.places, sitting); sitting -= here; return `<div class="hut"><b>${b}</b><div class="dots" role="img" aria-label="${here} of ${choice.places} places taken">${Array.from({ length: choice.places }, (_, i) => `<i class="${i < here ? 'in' : ''}"></i>`).join('')}</div><span>${here} of ${choice.places} places</span></div>`; }).join('')
    + (d.outside > 0 ? `<div class="hut out"><b>${recipe.byHand ? 'By hand' : 'Without a place'}</b><div class="dots">${'<i class="in"></i>'.repeat(d.outside)}</div><span>${people(d.outside)}${recipe.byHand ? ', 4 times slower' : ', doing nothing'}</span></div>` : '') || `<div class="hut out"><b>No ${b}</b><span>and nobody at work</span></div>`;
  $('batch').innerHTML = `<span>${d.work > 0 ? `A batch has begun: ${show(d.work)} of ${show(shop.whole)} days of work` : 'No batch has begun'}</span><i style="--w:${(100 * d.work) / shop.whole}%"></i>`;
  $('recipe').innerHTML = `<b>One batch of ${good}:</b> ${recipe.ways[0]!.inputs.map(({ goods, qty }) => `${qty / 1000} ${either(goods)}`).join(' + ')} gives ${recipe.qty / 1000}. It takes ${show(shop.whole)} days of one person’s work${data.buildings.find(({ id }) => id === recipe.building)!.workers === 2 ? ' (a mill needs two people)' : ''}${recipe.byHand ? `, or ${show(shop.whole * 4)} by hand` : ''}. With nothing missing: <b>${show(shop.most)} a day</b>.`;
  $('stock').innerHTML = [...d.materials.map(({ goods, left }) => [either(goods), left, 'in']), [good, d.stock, 'made']].map(([name, n, kind]) => `<div class="good ${kind}"><span>${name}</span><i style="--w:${(n as number) / 2}%"></i><span>${show(n as number)} of 200</span></div>`).join('');
  $('charts').innerHTML = chart(`${good[0]!.toUpperCase()}${good.slice(1)} made each day`, (o) => o.made, true) + chart(`${good[0]!.toUpperCase()}${good.slice(1)} in store`, (o) => o.stock, false);
  const stops = shop.days.filter((o) => o.stopped).length; $('sum').textContent = `So far: ${show(shop.days.reduce((n, o) => n + o.made, 0))} made, and ${stops} ${stops === 1 ? 'day' : 'days'} on which somebody had nothing to do.`;
  for (const key of ['people', 'buildings', 'supply'] as const) { $(`n-${key}`).textContent = String(choice[key]); document.querySelector<HTMLButtonElement>(`[data-less="${key}"]`)!.disabled = choice[key] === 0; document.querySelector<HTMLButtonElement>(`[data-more="${key}"]`)!.disabled = choice[key] === MOST[key]; }
  $('of').textContent = `${b[0]!.toUpperCase()}${b.slice(1)}`;
  for (const key of ['places', 'tools'] as const) document.querySelectorAll<HTMLElement>(`[data-${key}]`).forEach((e) => e.setAttribute('aria-pressed', String(choice[key] === +e.dataset[key]!)));
  $('play').textContent = timer ? 'Pause' : 'Play'; for (const id of ['play', 'day', 'all']) $<HTMLButtonElement>(id).disabled = today() >= LAST;
}
const pass = (days: number): void => { for (let i = 0; i < days && today() < LAST; i++) shop.next(); if (today() >= LAST) stop(); at = undefined; draw(); };
function stop(): void { clearInterval(timer); timer = undefined; }
function start(): void { stop(); at = undefined; shop = new Shop(data, choice); draw(); }
$('play').onclick = () => { if (timer) stop(); else timer = setInterval(() => pass(1), 350); draw(); };
$('day').onclick = () => pass(1); $('all').onclick = () => { stop(); pass(LAST); }; $('again').onclick = start;
const pick = $<HTMLSelectElement>('good'), group = (title: string, rows: typeof recipes): string => `<optgroup label="${title}">${rows.map(({ id, makes }) => `<option value="${id}">${nameOf(makes)}</option>`).join('')}</optgroup>`, stone = recipes.filter((r) => data.technologies.find(({ id }) => id === r.technology)!.era === 'stone');
pick.innerHTML = group('Stone', stone) + group('Can be made by hand', recipes.filter((r) => r.byHand)) + group('Bronze', recipes.filter((r) => !r.byHand && !stone.includes(r)));
pick.value = choice.recipe; pick.onchange = () => { choice.recipe = pick.value; start(); };
document.addEventListener('click', ({ target }) => {
  const b = (target as Element).closest<HTMLElement>('[data-less],[data-more],[data-places],[data-tools]'); if (!b) return; const { less, more, places, tools } = b.dataset;
  if (places) { choice.places = +places; start(); return; }
  if (tools) choice.tools = +tools; const key = (less ?? more) as keyof typeof MOST | undefined; if (key) choice[key] += less ? -1 : 1;
  shop.choose(choice); if (today() === 0) start(); else draw();
});
$('charts').addEventListener('pointermove', (e) => { const svg = (e.target as Element).closest('svg'); if (!svg) return; const box = svg.getBoundingClientRect(), to = Math.max(0, Math.min(today(), Math.ceil((((e.clientX - box.left) / box.width) * W - LEFT) / wide))); if (to !== at) { at = to; draw(); } });
$('charts').addEventListener('pointerleave', () => { if (at !== undefined) { at = undefined; draw(); } });
Object.assign(globalThis, { alive: { Shop, data, pass, recipes } });
start();
