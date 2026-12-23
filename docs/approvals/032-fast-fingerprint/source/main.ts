// The page of report 032: times both ways of making the fingerprint in the reader's own browser.
import gameData from '../../../../game/packages/data/game_data.json' with { type: 'json' };
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import { DailyFingerprint, hashWorld } from '../../../../game/packages/sim/src/index.ts';
import codes from './codes.json' with { type: 'json' };
import type { Kind, Playing } from './worlds.ts';
import { oldWay, start } from './worlds.ts';

const DAYS = 3, TICKS = 20, LIMIT = 10;
const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const data = loadGameData(gameData);
const pretty = (code: string): string => code.replace(/(.{4})(?=.)/g, '$1 ');
const ms = (time: number): string => `${time < 10 ? time.toFixed(1) : Math.round(time)} ms`;
const rest = (): Promise<void> => new Promise((next) => setTimeout(next, 0));
let game: Playing, old: number[] = [], now: number[] = [], busy = false;

function plot(id: string, times: number[], top: number): void {
  const at = (value: number): string => `${(value / top) * 100}%`;
  const lines = [top / 2, top].map((value) => `<hr style="bottom:${at(value)}"><b style="bottom:${at(value)}">${value}</b>`).join('');
  const bars = Array.from({ length: DAYS * TICKS }, (_, i) => `<span data-tip="Day ${Math.floor(i / TICKS) + 1}, tick ${(i % TICKS) + 1}: ${times[i] === undefined ? 'not yet' : times[i] ? ms(times[i]) : 'nothing'}"><i style="height:${at(times[i] ?? 0)}"></i></span>`).join('');
  $(id).innerHTML = `${lines}<hr class="limit" style="bottom:${at(LIMIT)}"><b style="bottom:${at(LIMIT)}">${LIMIT}</b>${bars}`;
}
function draw(): void {
  const most = Math.max(20, ...old, ...now), step = 10 ** Math.floor(Math.log10(most)), top = Math.ceil(most / step / 2) * step * 2;
  plot('old', old, top); plot('now', now, top);
  const day = (times: number[]): string => ms(times.reduce((sum, time) => sum + time, 0) / Math.max(1, times.length / TICKS));
  for (const [name, times] of [['old', old], ['now', now]] as const) { $(`${name}max`).textContent = times.length ? ms(Math.max(...times)) : ''; $(`${name}day`).textContent = times.length ? day(times) : ''; }
}
function lock(on: boolean): void { busy = on; for (const one of document.querySelectorAll<HTMLButtonElement>('button,select')) one.disabled = on; }

async function time(): Promise<void> {
  if (busy) return; lock(true);
  const size = $<HTMLSelectElement>('size').value, kind = $<HTMLSelectElement>('kind').value as Kind;
  old = []; now = []; draw(); $('head').textContent = 'Making the world …'; $('sub').textContent = ''; for (const id of ['changed', 'here', 'there', 'agree']) $(id).textContent = '';
  await rest(); await rest();
  game = start(size, kind, data); oldWay(game.world);
  const daily = new DailyFingerprint(game.world); let code = '';
  for (let i = 1; i <= DAYS * TICKS; i++) {
    game.tick();
    const from = performance.now(), made = daily.afterStep(game.world); now.push(performance.now() - from);
    const before = performance.now(); if (made) oldWay(game.world); old.push(made ? performance.now() - before : 0);
    code = made ?? code;
    if (i % 5 === 0) { $('head').textContent = `Playing day ${Math.ceil(i / TICKS)} of ${DAYS} …`; draw(); await rest(); }
  }
  const most = Math.max(...now), there = (codes as Record<string, string>)[`${size} ${kind}`]!;
  $('head').textContent = `From ${ms(Math.max(...old))} in one tick to at most ${ms(most)}`;
  $('sub').textContent = `${game.world.regions.length.toLocaleString('en')} regions, land and sea. The dashed line is the goal: at most ${LIMIT} ms, ${most <= LIMIT ? 'met here' : 'not met here'}.`;
  $('here').textContent = pretty(code); $('there').textContent = pretty(there);
  $('agree').className = code === there ? 'good' : 'bad'; $('agree').textContent = code === there ? '✓ The same code' : '✗ Not the same. Please tell Claude.';
  places = [...numbers(game.world)]; $('count').textContent = places.length.toLocaleString('en');
  lock(false); $('time').focus({ preventScroll: true });
}

interface Place { holder: Record<string, number>; key: string; path: string[] }
let places: Place[] = [];
/** Every number in the world. Ids are left alone: a wrong one is refused, not read. */
function* numbers(holder: object, path: string[] = []): Generator<Place> {
  for (const [key, value] of Object.entries(holder)) {
    if (key === 'id') continue;
    if (typeof value === 'number') yield { holder: holder as Place['holder'], key, path: [...path, key] };
    else if (typeof value === 'object' && value !== null) yield* numbers(value as object, [...path, key]);
  }
}
const anyNumber = (): Place => places[Math.floor(Math.random() * places.length)]!;
const say = ([table = '', ...inside]: string[]): string => `${table}${inside.map((part, i) => (/^\d+$/.test(part) ? ` ${Number(part).toLocaleString('en')}` : `${i ? ', ' : ' '}${part}`)).join('')}`;
function one(): void {
  const before = hashWorld(game.world), { holder, key, path } = anyNumber(), value = holder[key]!;
  holder[key] = value + 1; const after = hashWorld(game.world); holder[key] = value;
  $('changed').innerHTML = `<table><tbody><tr><th>Changed</th><td>${say(path)}: ${value} to ${value + 1}</td></tr><tr><th>Code before</th><td><code>${pretty(before)}</code></td></tr><tr><th>Code after</th><td><code>${pretty(after)}</code></td></tr></tbody></table><p class="${after === before ? 'bad' : 'good'}" style="margin:8px 0 0">${after === before ? '✗ Missed' : '✓ Noticed'}</p>`;
}
async function many(): Promise<void> {
  if (busy) return; lock(true);
  const before = hashWorld(game.world); let noticed = 0;
  for (let i = 1; i <= 200; i++) {
    const { holder, key } = anyNumber(), value = holder[key]!;
    holder[key] = value + 1; if (hashWorld(game.world) !== before) noticed += 1; holder[key] = value;
    if (i % 10 === 0) { $('changed').textContent = `${i} tried …`; await rest(); }
  }
  $('changed').innerHTML = `<p class="${noticed === 200 ? 'good' : 'bad'}">${noticed === 200 ? '✓' : '✗'} ${noticed} of 200 changes noticed</p>`; lock(false); $('many').focus({ preventScroll: true });
}
const tip = $('tip');
addEventListener('pointermove', (event) => {
  const over = (event.target as Element).closest?.<HTMLElement>('[data-tip]'); tip.hidden = !over; if (!over) return;
  tip.textContent = over.dataset.tip!; tip.style.left = `${Math.min(event.clientX + 12, innerWidth - tip.offsetWidth - 8)}px`; tip.style.top = `${event.clientY - 40}px`;
});
$('time').onclick = () => void time(); $('one').onclick = one; $('many').onclick = () => void many();
$('size').onchange = $('kind').onchange = () => void time();
Object.assign(globalThis, { alive: { time, one, many, busy: () => busy } });
void time();
