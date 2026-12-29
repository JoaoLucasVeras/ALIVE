// The page of report 045: a plan with shares, and what the game's own code makes of it. Nothing here is a stand-in but the plan.
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json';
import type { Job, WorkPlan } from '../../../../game/packages/sim/src/index.ts';
import { createSettlement, fx, shareWorkers, workersOf } from '../../../../game/packages/sim/src/index.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const data = loadGameData(gameData), MOST = 300;
const JOBS: { job: Job; name: string; note: string }[] = [
  { job: { kind: 'gather', resource: 'berries' }, name: 'Gathering', note: 'berries' },
  { job: { kind: 'gather', resource: 'wood' }, name: 'Gathering', note: 'wood' },
  { job: { kind: 'craft', building: 'knappers_hut' }, name: 'Crafting', note: 'in the knapper’s hut' },
  { job: { kind: 'build' }, name: 'Building', note: '' },
  { job: { kind: 'haul' }, name: 'Hauling', note: '' },
  { job: { kind: 'learn' }, name: 'Learning', note: '' },
];
const PLANS: Record<string, number[]> = { food: [12, 2, 2, 2, 2, 0], build: [6, 4, 2, 6, 1, 1], even: [2, 2, 2, 2, 2, 2] };
const state = { people: 10, shares: [...PLANS.food!] };
let timer: ReturnType<typeof setInterval> | undefined;

export function sharesOut(people: number, shares: number[]): { workers: number; counts: number[]; alone: number[]; exact: number[] } {
  const workers = workersOf({ ...createSettlement(0, 0, 0), people: fx(people) }, data);
  const plan: WorkPlan = JOBS.map(({ job }, i) => ({ ...job, share: fx(shares[i]!) }));
  const given = shareWorkers(workers, plan), key = (row: object) => JSON.stringify(Object.entries(row).filter(([name]) => name !== 'workers' && name !== 'share'));
  const total = shares.reduce((a, b) => a + b, 0), exact = shares.map((share) => (total ? (workers * share) / total : 0));
  return { workers, counts: plan.map((row) => given.find((other) => key(other) === key(row))?.workers ?? 0), exact, alone: exact.map(Math.round) };
}
const sum = (all: number[]): number => all.reduce((a, b) => a + b, 0);

$('rows').innerHTML = JOBS.map(({ name, note }, i) => `<tr><th scope="row">${name}${note ? ` <small>${note}</small>` : ''}</th>
  <td class="set"><button data-less="${i}" aria-label="Less ${name} ${note}">−</button><b id="s${i}"></b><button data-more="${i}" aria-label="More ${name} ${note}">+</button></td>
  <td id="e${i}" class="n"></td><td id="a${i}" class="n alone"></td><td class="got"><b id="c${i}"></b><span id="d${i}" class="dots"></span></td></tr>`).join('');

function draw(): void {
  const { people, shares } = state, { workers, counts, alone, exact } = sharesOut(people, shares);
  $('people').textContent = String(people); $<HTMLInputElement>('slide').value = String(people);
  $('workers').textContent = String(workers); $('rest').textContent = String(people - workers);
  JOBS.forEach((_, i) => {
    $(`s${i}`).textContent = String(shares[i]); $(`e${i}`).textContent = exact[i]!.toFixed(2); $(`a${i}`).textContent = String(alone[i]); $(`c${i}`).textContent = String(counts[i]);
    $(`d${i}`).innerHTML = '<i></i>'.repeat(counts[i]!);
  });
  const none = sum(counts) === 0, off = sum(alone) - workers;
  $('exact').textContent = sum(exact).toFixed(2); $('alone').textContent = String(sum(alone)); $('sum').textContent = String(sum(counts));
  $('alone').className = `n alone${off && !none ? ' bad' : ''}`;
  $('says').textContent = none ? (workers ? 'Nobody works: the plan is empty.' : 'Nobody here can work.')
    : off > 0 ? `Rounding each job alone would need ${off} more than there are. The game gives ${sum(counts)} of ${workers}.`
    : off < 0 ? `Rounding each job alone would leave ${-off} without a job. The game gives ${sum(counts)} of ${workers}.`
    : `All ${workers} have a job.`;
  $('grow').innerHTML = [10, 20, 30, 50, 80, 150, 234].map((n) => { const row = sharesOut(n, shares); return `<tr><th scope="row">${n}</th><td>${row.workers}</td>${row.counts.map((c) => `<td>${c}</td>`).join('')}</tr>`; }).join('');
  document.querySelectorAll<HTMLElement>('[data-plan]').forEach((b) => b.setAttribute('aria-pressed', String(String(PLANS[b.dataset.plan!]) === String(shares))));
  document.querySelectorAll<HTMLButtonElement>('[data-less]').forEach((b) => { b.disabled = shares[+b.dataset.less!] === 0; });
  document.querySelectorAll<HTMLButtonElement>('[data-more]').forEach((b) => { b.disabled = shares[+b.dataset.more!] === 20; });
  $('play').textContent = timer ? 'Pause' : 'Let it grow'; $<HTMLButtonElement>('play').disabled = people >= MOST;
}
function set(people: number): void { state.people = Math.max(0, Math.min(MOST, people)); if (state.people >= MOST) stop(); draw(); }
function stop(): void { clearInterval(timer); timer = undefined; }
$('slide').oninput = () => { stop(); set(+$<HTMLInputElement>('slide').value); };
$('play').onclick = () => { if (timer) stop(); else timer = setInterval(() => set(state.people + 1), 220); draw(); };
document.addEventListener('click', ({ target }) => {
  const { less, more, plan, size } = ((target as Element).closest<HTMLElement>('button')?.dataset ?? {}) as Record<string, string | undefined>;
  if (less) state.shares[+less]!--; else if (more) state.shares[+more]!++; else if (plan) state.shares = [...PLANS[plan]!]; else if (size) { stop(); state.people = +size; } else return;
  draw();
});
Object.assign(globalThis, { alive: { sharesOut, set, state, draw } });
draw();
