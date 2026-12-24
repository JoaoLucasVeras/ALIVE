// The page of report 033. The thread, the messages, the map and the save are the game's own code.
import gameData from '../../../../game/packages/data/game_data.json' with { type: 'json' };
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import type { MapSize, Terrain } from '../../../../game/packages/mapgen/src/index.ts';
import { PEOPLES } from '../../../../game/packages/mapgen/src/index.ts';
import type { Speed } from '../../../../game/packages/sim/src/index.ts';
import { createWorld, hashWorld, loadWorld, step } from '../../../../game/packages/sim/src/index.ts';
import type { ViewChanges } from '../../../../game/apps/client/src/session/player-view.ts';
import { testThread } from '../../../../game/apps/client/src/session/test-thread.ts';
import type { Thread } from '../../../../game/apps/client/src/session/worker-session.ts';
import { WorkerSession } from '../../../../game/apps/client/src/session/worker-session.ts';
import { clock, pageRules } from './rules.ts';

declare const THREAD: string;
type Way = 'beside' | 'inside';
const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const data = loadGameData(gameData), rules = pageRules(data), WIDE = Math.sqrt(3), LINE = 50;
const ms = (time: number): string => (time >= 1000 ? `${(time / 1000).toFixed(1)} s` : `${Math.round(time)} ms`);
const sleep = (time: number): Promise<void> => new Promise((next) => setTimeout(next, time));
const frame = (): Promise<number> => new Promise((next) => requestAnimationFrame(next));
const GROUND: Record<Terrain, readonly [string, string]> = {
  plains: ['#cfdfa6', '#74874f'], forest: ['#83b062', '#456534'], hills: ['#dccb98', '#8b7a52'], mountain: ['#958e82', '#aaa396'], desert: ['#f2dfa0', '#b39c60'],
  wetland: ['#8cc2a2', '#3f7a68'], tundra: ['#eef2ec', '#c3cdc6'], lake: ['#4f9bd0', '#5aa7dc'], sea: ['#a5cbe6', '#1f3d55'],
};
const dark = matchMedia('(prefers-color-scheme: dark)');
const code = URL.createObjectURL(new Blob([THREAD], { type: 'text/javascript' }));
const ACROSS = 44; // regions from left to right
const threads: Record<Way, (heavy?: boolean) => Thread> = { beside: (heavy) => new Worker(code, { name: heavy ? 'heavy' : '' }), inside: (heavy) => testThread({ data, clock, ...pageRules(data, heavy) }) };
const settings = (size: MapSize) => ({ seed: 33, size, civilisations: PEOPLES[size] });

let session: WorkerSession | undefined, way: Way = 'beside', size: MapSize = 'large', speed: Speed = 1, file: Uint8Array | undefined, busy = false;

// ---- The screen: a frame each time the browser can draw one. The gap between two is how long it stood still.
const gaps: number[] = []; let last = 0, worst = 0, x = 0;
function draw(now: number): void {
  if (last && !document.hidden) { const gap = now - last; gaps.push(gap); if (gaps.length > 240) gaps.shift(); worst = Math.max(worst, gap); }
  last = document.hidden ? 0 : now; requestAnimationFrame(draw);
  x = (now / 14) % 200; $('dot').style.left = `${x > 100 ? 200 - x : x}%`;
  const c = $<HTMLCanvasElement>('frames'), ratio = devicePixelRatio, [w, h] = [c.clientWidth, c.clientHeight], pen = c.getContext('2d')!;
  if (c.width !== Math.round(w * ratio)) { c.width = Math.round(w * ratio); c.height = Math.round(h * ratio); }
  pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.clearRect(0, 0, w, h);
  const style = getComputedStyle(c), soft = style.color, [good, bad] = ['--bar', '--late'].map((name) => style.getPropertyValue(name));
  const top = Math.max(200, ...gaps), wide = w / 240;
  gaps.forEach((gap, i) => { pen.fillStyle = gap > LINE ? bad! : good!; const tall = Math.max(1, (gap / top) * (h - 16)); pen.fillRect(i * wide, h - tall, Math.max(1, wide - 0.5), tall); });
  const at = h - (LINE / top) * (h - 16); pen.strokeStyle = soft; pen.setLineDash([4, 4]); pen.beginPath(); pen.moveTo(0, at); pen.lineTo(w, at); pen.stroke();
  pen.fillStyle = soft; pen.font = '13px Inter, sans-serif'; pen.fillText(`top: ${ms(top)}`, 4, 12);
  $('worst').textContent = ms(worst); $('worst').className = worst > LINE ? 'bad' : 'good';
}

// ---- The map of what the first people know, around their camp. After the first drawing only the regions that changed are drawn again.
function paint(ids?: readonly number[]): void {
  if (!session) return;
  const { regions, size: grid, movers, settlements } = session.getState(), c = $<HTMLCanvasElement>('map'), pen = c.getContext('2d')!, r = c.width / (WIDE * ACROSS), start = session.getState().start ?? 0;
  if (!ids) { pen.fillStyle = dark.matches ? '#26302c' : '#dfe5e0'; pen.fillRect(0, 0, c.width, c.height); }
  const spot = (id: number): [number, number] => { const row = Math.floor(id / grid.cols), home = Math.floor(start / grid.cols); return [c.width / 2 + r * WIDE * ((id % grid.cols) - (start % grid.cols) + (row % 2) / 2), c.height / 2 + r * 1.5 * (row - home)]; };
  for (const id of ids ?? regions.keys()) {
    const region = regions[id]; if (!region) continue;
    const [a, b] = spot(id); pen.beginPath(); for (let i = 0; i < 6; i++) pen.lineTo(a + r * 1.03 * Math.sin((i * Math.PI) / 3), b + r * 1.03 * Math.cos((i * Math.PI) / 3));
    pen.fillStyle = GROUND[region.land.mix[0]!.terrain][dark.matches ? 1 : 0]; pen.fill();
    if (!region.now) { pen.fillStyle = dark.matches ? '#121815a0' : '#ffffff80'; pen.fill(); }
  }
  const top = $<HTMLCanvasElement>('people'), over = top.getContext('2d')!; over.clearRect(0, 0, top.width, top.height);
  const mark = (id: number, wide: number, fill: string): void => { const [a, b] = spot(id); over.beginPath(); over.arc(a, b, wide, 0, 7); over.fillStyle = fill; over.fill(); over.lineWidth = 2; over.strokeStyle = '#fff'; over.stroke(); };
  for (const { region } of movers) mark(region, 7, '#12221c'); for (const { regions: [home] } of settlements) mark(home!, 11, '#c8452d');
}
let told = 0;
function hear(changes: ViewChanges): void {
  if (!session) return;
  const { tick, speed: now, stopped, regions } = session.getState();
  if (changes.regions || changes.movers) { told = changes.regions?.length ?? 0; paint(changes.regions?.map(({ land }) => land.id) ?? []); }
  $('day').textContent = `Day ${Math.floor(tick / 20) + 1}${now === 0 ? ', paused' : ''}`;
  $('sent').textContent = `${told.toLocaleString('en')} of ${regions.length.toLocaleString('en')}`;
  if (stopped) say(`The world stopped: ${stopped}`);
}
const say = (text: string, kind = ''): void => { $('say').textContent = text; $('say').className = kind; };
function show(): void {
  for (const one of document.querySelectorAll<HTMLButtonElement>('[data-way]')) one.setAttribute('aria-pressed', String(one.dataset.way === way));
  for (const one of document.querySelectorAll<HTMLButtonElement>('[data-speed]')) one.setAttribute('aria-pressed', String(Number(one.dataset.speed) === speed));
  $<HTMLSelectElement>('size').value = size; $<HTMLButtonElement>('load').disabled = busy || !file;
  for (const one of document.querySelectorAll<HTMLButtonElement>('.act:not(#load),select,[data-way]')) one.disabled = busy;
}
async function doing(work: () => Promise<void>): Promise<void> {
  if (busy) return; busy = true; show();
  try { await work(); } catch (error) { say(error instanceof Error ? error.message : String(error)); }
  busy = false; show();
}
/** Runs something and gives the longest time the screen stood still meanwhile. */
async function watch(work: () => Promise<unknown>): Promise<number> { await frame(); await frame(); worst = 0; await work(); await frame(); await frame(); return worst; }

async function take(making: Promise<WorkerSession>): Promise<void> {
  const next = await making; session?.close(); session = next; told = 0; next.subscribe(hear); paint(); hear({ tick: 0 });
}
const begin = (): Promise<void> => take(WorkerSession.start(settings(size), { thread: threads[way](), speed }));
const where = (): string => (way === 'beside' ? 'beside the screen' : 'on the screen’s own line');
const start = (): Promise<void> => doing(async () => { say('Making a world …'); file = undefined; const still = await watch(begin); say(`A new world, made ${where()}. The screen stood still for ${ms(still)} at most.`); });
const save = (): Promise<void> => doing(async () => { const still = await watch(async () => { file = await session!.save(); }); say(`Saved, ${Math.round(file!.length / 1024)} KB, ${where()}. The screen stood still for ${ms(still)} at most.`); });
const load = (): Promise<void> => doing(async () => { const still = await watch(() => take(WorkerSession.load(file!, { thread: threads[way](), speed }))); say(`Loaded. The screen stood still for ${ms(still)} at most.`); });
function pace(to: Speed): void { speed = to; session?.send({ type: 'SetSpeed', speed }); show(); }

/** Plays the same world again without any thread, in small bites, and compares the two. */
const same = (): Promise<void> => doing(async () => {
  const until = await loadWorld(await session!.save(), data);
  const world = createWorld(settings(size), data); rules.prepare(world);
  while (world.tick < until.tick) { say(`Playing the same world directly, day ${Math.floor(world.tick / 20) + 1} …`); for (const end = performance.now() + 12; world.tick < until.tick && performance.now() < end; ) step(world, data, [], rules.systems); await frame(); }
  const [a, b] = [hashWorld(until), hashWorld(world)], pretty = (text: string): string => text.replace(/(.{4})(?=.)/g, '$1 ');
  say(a === b ? `✓ Exactly the same after ${until.tick.toLocaleString('en')} ticks. Both have the code ${pretty(a)}.` : `✗ Not the same: ${pretty(a)} and ${pretty(b)}. Please tell Claude.`, a === b ? 'good' : 'bad');
});

const PARTS = ['Making the world', 'Playing at fast speed', 'Saving', 'Playing with pretend heavy rules'];
const compare = (): Promise<void> => doing(async () => {
  const chosen = { way, speed }, found: Record<Way, number[]> = { inside: [], beside: [] }; speed = 2;
  for (way of ['inside', 'beside'] as const) {
    show(); await take(WorkerSession.start({ ...settings('small'), seed: 1 }, { thread: threads[way](), speed })); // Once to warm up, so that neither way is timed cold.
    await sleep(600);
    const note = (part: number): void => say(`${way === 'inside' ? 'Before' : 'Now'}: ${PARTS[part]!.toLowerCase()} …`);
    note(0); found[way].push(await watch(begin)); note(1); found[way].push(await watch(() => sleep(3000))); note(2); found[way].push(await watch(async () => { file = await session!.save(); }));
    const kept = file!; note(3); await take(WorkerSession.load(kept, { thread: threads[way](true), speed })); found[way].push(await watch(() => sleep(3000)));
    await take(WorkerSession.load(kept, { thread: threads[way](), speed })); table(found);
  }
  ({ way, speed } = chosen); way = 'beside'; session!.send({ type: 'SetSpeed', speed });
  say('Done. The table shows the longest time the screen stood still.');
});
function table(found: Record<Way, number[]>): void {
  const top = Math.max(LINE, ...found.inside, ...found.beside);
  const bar = (time: number | undefined): string => (time === undefined ? '…' : `<i class="${time > LINE ? 'late' : ''}" style="width:${Math.max(1, (time / top) * 60)}%"></i> ${ms(time)}`);
  $('rows').innerHTML = PARTS.map((part, i) => `<tr><th>${part}</th><td>${bar(found.inside[i])}</td><td>${bar(found.beside[i])}</td></tr>`).join(''); $('result').hidden = false;
  Object.assign(globalThis, { found });
}

let taps = 0;
$('tap').onclick = (event) => { taps += 1; $('taps').textContent = `${taps} ${taps === 1 ? 'press' : 'presses'}, the last one answered after ${ms(Math.max(0, performance.now() - event.timeStamp))}`; };
for (const one of document.querySelectorAll<HTMLButtonElement>('[data-way]')) one.onclick = () => { way = one.dataset.way as Way; void start(); };
for (const one of document.querySelectorAll<HTMLButtonElement>('[data-speed]')) one.onclick = () => pace(Number(one.dataset.speed) as Speed);
$('size').onchange = () => { size = $<HTMLSelectElement>('size').value as MapSize; void start(); };
$('new').onclick = () => void start(); $('save').onclick = () => void save(); $('load').onclick = () => void load(); $('same').onclick = () => void same(); $('compare').onclick = () => void compare();
dark.addEventListener('change', () => paint());
Object.assign(globalThis, { alive: { busy: () => busy, state: () => session?.getState(), calm: () => { worst = 0; gaps.length = 0; } } });
requestAnimationFrame(draw); void start();
