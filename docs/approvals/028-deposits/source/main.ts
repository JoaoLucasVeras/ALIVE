// The page of report 028. The world, its deposits and every day's growth are the game's own code.
// Only the workers are this page's: gathering, with tools and stores, is a later step of the game.
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json';
import type { Terrain } from '../../../../game/packages/mapgen/src/index.ts';
import { isWater, mainTerrain } from '../../../../game/packages/mapgen/src/index.ts';
import type { Deposit, World } from '../../../../game/packages/sim/src/index.ts';
import { canFind, createWorld, depositsIn, farm, fx, hashWorld, kindsByResource, mul, regrowth, step, takeFrom, TICKS_PER_DAY, toNumber } from '../../../../game/packages/sim/src/index.ts';

const $ = <T extends Element = HTMLElement>(id: string): T => document.getElementById(id) as unknown as T;
const value = (id: string): string => $<HTMLSelectElement>(id).value;
const data = loadGameData(gameData), kinds = kindsByResource(data), YEAR = data.defaults.time.daysPerYear;
const resource = new Map(data.resources.map((row) => [row.id, row]));
const dark = matchMedia('(prefers-color-scheme: dark)');
const GROUND: Record<Terrain, readonly [string, string, string]> = {
  plains: ['Plains', '#cfdfa6', '#74874f'], forest: ['Forest', '#83b062', '#456534'], hills: ['Hills', '#dccb98', '#8b7a52'],
  mountain: ['Mountains', '#958e82', '#aaa396'], desert: ['Desert', '#f2dfa0', '#b39c60'], wetland: ['Wetland', '#8cc2a2', '#3f7a68'],
  tundra: ['Tundra', '#eef2ec', '#c3cdc6'], lake: ['Lake', '#4f9bd0', '#5aa7dc'], sea: ['Sea', '#a5cbe6', '#1f3d55'],
};
const NAMES: Record<string, string> = { wood: 'Forest', game: 'Game', fish: 'Fish', stone: 'Quarry', copper_ore: 'Copper vein', iron_ore: 'Iron vein', tin_ore: 'Tin vein', gold: 'Gold vein', coal: 'Coal seam', oil: 'Oil field', soil: 'Farmland' };
const KNOWS: [string, string[]][] = [['Nothing yet', []], ['Prospecting', ['prospecting']], ['Prospecting and Geology', ['geology', 'prospecting']], ['Those and Oil drilling', ['geology', 'oil_drilling', 'prospecting']]];
const WIDE = Math.sqrt(3), AROUND = { cols: 5, rows: 4 };

let world: World, day = 0, picked = 0, chosen = 'wood', running = false;
/** Workers by deposit, farmed regions, and what was left at the start of every day. */
let workers = new Map<number, number>(), farmed = new Set<number>(), past = new Map<string, number[]>();
/** Farming ends by itself on this day, for the example with rest. */
let restFrom = Infinity;

const count = (n: number): string => n.toLocaleString('en', { maximumFractionDigits: 1 });
const technologies = (): string[] => KNOWS[Number(value('knows'))]![1];
const sees = (id: string): boolean => canFind({ technologies: technologies() }, id, data);
/** The regions shown: a window around the start. */
function shown(): number[] {
  const { cols, rows } = world.size, start = world.starts[Number(value('start'))] ?? 0, row = Math.trunc(start / cols), list: number[] = [];
  for (let r = row - AROUND.rows; r <= row + AROUND.rows; r++) for (let c = (start % cols) - AROUND.cols; c <= (start % cols) + AROUND.cols; c++) if (r >= 0 && r < rows && c >= 0 && c < cols) list.push(r * cols + c);
  return list;
}
const note = (): void => { for (const id of shown()) { const region = world.regions[id]!; if (!isWater(region)) keep(`${id} soil`, toNumber(region.fertility) * 100); for (const d of depositsIn(world, id)) keep(`${id} ${d.resource}`, toNumber(d.left)); } };
const keep = (name: string, left: number): void => { const list = past.get(name) ?? []; list.push(left); past.set(name, list); };

function passDay(): void {
  for (const [id, many] of workers) { const d = world.deposits[id]!; takeFrom(d, mul(resource.get(d.resource)!.perWorkerPerDay!, fx(many))); }
  if (day < restFrom) for (const id of farmed) farm(world.regions[id]!, data); else farmed.clear();
  for (let i = 0; i < TICKS_PER_DAY; i++) step(world, data);
  day++; note();
}
function begin(): void {
  const box = $<HTMLInputElement>('seed'); if (!/^\d{1,9}$/.test(box.value)) box.value = '6';
  world = createWorld({ seed: Number(box.value), civilisations: 5 }, data);
  day = 0; restFrom = Infinity; workers = new Map(); farmed = new Set(); past = new Map(); play(false); note();
  if (!shown().includes(picked)) picked = world.starts[Number(value('start'))]!;
}

const fullness = (id: number, what: string): number | undefined => {
  const region = world.regions[id]!; if (what === 'soil') return isWater(region) ? undefined : toNumber(region.fertility);
  const d = depositsIn(world, id).find((row) => row.resource === what); return d && d.left / d.size;
};
interface Spot { id: number; x: number; y: number }
function spots(): { r: number; list: Spot[] } {
  const { width, height } = $<HTMLCanvasElement>('map'), { cols } = world.size, start = world.starts[Number(value('start'))]!, row = Math.trunc(start / cols);
  const r = Math.min(width / ((AROUND.cols * 2 + 1.5) * WIDE), height / (AROUND.rows * 3 + 2));
  const at = (id: number): [number, number] => { const y = Math.trunc(id / cols); return [((id % cols) + (y & 1) / 2) * WIDE * r, y * 1.5 * r]; };
  const [x0, y0] = [at(row * cols + (start % cols))[0], at(start)[1]], shift = (row & 1 ? 0.25 : -0.25) * WIDE * r;
  return { r, list: shown().map((id) => { const [x, y] = at(id); return { id, x: width / 2 + x - x0 + shift, y: height / 2 + y - y0 }; }) };
}
function drawMap(): void {
  const canvas = $<HTMLCanvasElement>('map'), box = canvas.getBoundingClientRect(), one = devicePixelRatio; canvas.width = box.width * one; canvas.height = box.height * one;
  const g = canvas.getContext('2d')!, { r, list } = spots(), what = value('show'), mode = dark.matches ? 2 : 1;
  g.fillStyle = GROUND.sea[mode]; g.fillRect(0, 0, canvas.width, canvas.height); g.textAlign = 'center'; g.textBaseline = 'middle';
  const hex = (x: number, y: number, size: number): void => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = (Math.PI / 180) * (60 * i - 30); g.lineTo(x + Math.cos(a) * size, y + Math.sin(a) * size); } g.closePath(); };
  for (const { id, x, y } of list) {
    g.fillStyle = GROUND[mainTerrain(world.regions[id]!)][mode]; hex(x, y, r - one); g.fill();
    const part = sees(what) ? fullness(id, what) : undefined;
    if (part !== undefined) {
      g.beginPath(); g.arc(x, y, r * 0.44, 0, 7); g.fillStyle = mode === 2 ? '#121815' : '#fff'; g.fill();
      g.beginPath(); g.moveTo(x, y); g.arc(x, y, r * 0.38, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part); g.closePath(); g.fillStyle = mode === 2 ? '#5fd3ac' : '#0f6e56'; g.fill();
      g.beginPath(); g.arc(x, y, r * 0.38, 0, 7); g.strokeStyle = mode === 2 ? '#a3b1aa' : '#5d6a64'; g.lineWidth = one; g.stroke();
    }
  }
  // Words last, so no other region covers them.
  for (const { id, x, y } of list) {
    const many = farmed.has(id) && what === 'soil' ? 'farmed' : depositsIn(world, id).filter((d) => d.resource === what && workers.get(d.id)).map((d) => `${workers.get(d.id)} at work`)[0];
    if (many) label(many, x, y + r * 0.68);
    if (world.starts.includes(id)) label('start', x, y - r * 0.68);
  }
  const at = list.find(({ id }) => id === picked);
  if (at) { hex(at.x, at.y, r); g.strokeStyle = mode === 2 ? '#fff' : '#12221c'; g.lineWidth = 3 * one; g.stroke(); }
  function label(text: string, x: number, y: number): void { g.font = `600 ${Math.max(11 * one, r * 0.24)}px Inter, sans-serif`; g.lineWidth = 3 * one; g.lineJoin = 'round'; g.strokeStyle = mode === 2 ? '#121815' : '#fff'; g.strokeText(text, x, y); g.fillStyle = mode === 2 ? '#e4ece8' : '#1d2622'; g.fillText(text, x, y); }
  const grounds = [...new Set(list.map(({ id }) => mainTerrain(world.regions[id]!)))];
  $('key').innerHTML = `<span>${sees(what) ? 'A disc shows how much is left: full green is untouched' : `${NAMES[what]} is hidden: this people cannot find it yet`}</span>` + grounds.map((t) => `<span><i style="background:${GROUND[t][mode]}"></i>${GROUND[t][0]}</span>`).join('');
}

function drawSide(): void {
  const region = world.regions[picked]!, list = depositsIn(world, picked), water = isWater(region);
  $('title').textContent = world.starts.includes(picked) ? `The start of people ${world.starts.indexOf(picked) + 1}` : `Region ${picked}`;
  $('ground').textContent = region.mix.map(({ terrain, share }) => `${GROUND[terrain][0]} ${share / 10}%`).join(', ');
  const visible = list.filter((d) => sees(d.resource)), names = [...visible.map((d) => d.resource), ...(water ? [] : ['soil'])];
  if (!names.includes(chosen)) chosen = names[0] ?? 'soil';
  const row = (what: string, is: string, part: number, why: string, set: string): string => `<div class="dep"><div><button class="name" data-what="${what}" aria-pressed="${what === chosen}">${NAMES[what]}</button> <span class="is">${is}</span></div><div class="track"><i style="width:${part * 100}%"></i></div><div class="why">${why}</div><div class="set">${set}</div></div>`;
  const deposit = (d: Deposit): string => {
    const grows = toNumber(regrowth(d.size, kinds.get(d.resource)!)), each = toNumber(resource.get(d.resource)!.perWorkerPerDay!), many = workers.get(d.id) ?? 0;
    const why = grows ? `Grows back ${count(grows)} a day, enough for ${count(grows / each)} workers` : d.left === 0 ? '<span class="out">Empty for good</span>' : many ? `Never grows back. Empty in ${count(Math.ceil(toNumber(d.left) / (each * many)) / YEAR)} years` : 'Never grows back';
    return row(d.resource, `${count(toNumber(d.left))} of ${count(toNumber(d.size))}`, d.left / d.size, why, `<button data-id="${d.id}" data-by="-1" aria-label="${NAMES[d.resource]}: fewer workers">−</button><b>${many}</b><button data-id="${d.id}" data-by="1" aria-label="${NAMES[d.resource]}: more workers">+</button> workers`);
  };
  const soil = toNumber(region.fertility), hidden = [...new Set(list.filter((d) => !sees(d.resource)).map((d) => kinds.get(d.resource)!.revealedBy!))].map((id) => data.technologies.find((t) => t.id === id)!.name);
  const focus = document.activeElement?.closest<HTMLElement>('#deps button, #deps input'), again = focus && (focus.dataset.what ? `[data-what="${focus.dataset.what}"]` : focus.dataset.id ? `[data-id="${focus.dataset.id}"][data-by="${focus.dataset.by}"]` : 'input');
  $('deps').innerHTML = visible.map(deposit).join('') + (water ? '' : row('soil', `${count(soil * 100)}% fertile`, soil, farmed.has(picked) ? 'Loses 0.1% each day it is farmed' : soil < 1 ? 'Resting: wins back 0.1% a day' : 'Loses 0.1% each day it is farmed', `<label><input type="checkbox" ${farmed.has(picked) ? 'checked' : ''}>Farm it</label>`)) + (hidden.length ? `<p class="soft" style="margin-top:8px">More lies here, hidden until ${hidden.join(' and ')}.</p>` : '') + (names.length ? '' : '<p class="soft">Nothing here runs down.</p>');
  if (again) $('deps').querySelector<HTMLElement>(again)?.focus();
  $('date').textContent = `Year ${Math.trunc(day / YEAR) + 1}, day ${(day % YEAR) + 1}`;
  drawChart();
}

/** One line: what was left at the start of each day. */
function drawChart(): void {
  const list = past.get(`${picked} ${chosen}`) ?? [], d = depositsIn(world, picked).find((row) => row.resource === chosen), top = d ? toNumber(d.size) : 100, unit = chosen === 'soil' ? '%' : '';
  $('chart').hidden = list.length === 0; if (list.length === 0) { $('years').innerHTML = ''; return; }
  const w = Math.max(260, $('chart').clientWidth), h = 190, left = 44, right = 12, up = 34, down = 24, years = Math.max(2, Math.ceil((list.length - 1) / YEAR));
  const x = (n: number): number => left + (n / (years * YEAR)) * (w - left - right), y = (v: number): number => up + (1 - v / top) * (h - up - down);
  const every = [1, 2, 5, 10, 20, 50, 100].find((n) => years / n <= 6) ?? 200, last = list.length - 1;
  const path = list.map((v, n) => (n % Math.ceil(list.length / 600) === 0 || n === last ? `${x(n).toFixed(1)},${y(v).toFixed(1)}` : '')).filter(Boolean).join(' ');
  $('chart').innerHTML = `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="${NAMES[chosen]} left over time: ${count(list[last]!)}${unit} now"><text x="0" y="14" fill="var(--ink)" font-weight="600" font-size="14.5">${NAMES[chosen]}: what is left, by year</text>${[0, 0.5, 1].map((p) => `<line x1="${left}" x2="${w - right}" y1="${y(p * top)}" y2="${y(p * top)}" stroke="var(--line)"/><text x="${left - 7}" y="${y(p * top) + 4}" text-anchor="end" font-size="12.5" fill="var(--soft)">${count(p * top)}${unit}</text>`).join('')}${Array.from({ length: Math.floor(years / every) + 1 }, (_, i) => `<text x="${x(i * every * YEAR)}" y="${h - 5}" text-anchor="middle" font-size="12.5" fill="var(--soft)">${i * every}</text>`).join('')}<polyline points="${path}" fill="none" stroke="var(--green)" stroke-width="2" stroke-linejoin="round"/><circle cx="${x(last)}" cy="${y(list[last]!)}" r="4.5" fill="var(--green)" stroke="var(--bg)" stroke-width="2"/><line id="hair" y1="${up}" y2="${h - down}" stroke="var(--soft)" visibility="hidden"/></svg><div id="tip" hidden></div>`;
  $('chart').onpointermove = (event) => {
    const box = $('chart').getBoundingClientRect(), n = Math.min(last, Math.max(0, Math.round(((event.clientX - box.left - left) / (w - left - right)) * years * YEAR))), tip = $('tip');
    $('hair').setAttribute('x1', String(x(n))); $('hair').setAttribute('x2', String(x(n))); $('hair').setAttribute('visibility', 'visible');
    tip.hidden = false; tip.textContent = `Year ${Math.trunc(n / YEAR) + 1}, day ${(n % YEAR) + 1}: ${count(list[n]!)}${unit}`; tip.style.top = `${up - 6}px`; tip.style.left = `${Math.min(w - tip.offsetWidth, Math.max(0, x(n) - tip.offsetWidth / 2))}px`;
  };
  $('chart').onpointerleave = () => { $('tip').hidden = true; $('hair').setAttribute('visibility', 'hidden'); };
  $('years').innerHTML = `<tr><th>After</th><th>Left</th></tr>${list.filter((_, n) => n % YEAR === 0).map((v, n) => `<tr><td>${n} years</td><td>${count(v)}${unit}</td></tr>`).join('')}`;
}
/** For the report's own checks: days without waiting, and the fingerprint of a world that was used and grew back. */
Object.assign(globalThis, { alive: {
  days: (n: number) => { for (let i = 0; i < n; i++) passDay(); draw(); },
  print: (seed: number) => { const w = createWorld({ seed, civilisations: 3, size: 'small' }, data); for (const d of w.deposits) takeFrom(d, fx(d.id % 700)); for (let i = 0; i < 30 * TICKS_PER_DAY; i++) step(w, data); return hashWorld(w); },
} });
const draw = (): void => { drawMap(); drawSide(); };

function play(on: boolean): void { running = on; $('play').textContent = on ? 'Pause' : 'Play'; }
let before = 0, owed = 0;
/** 20 days a second, forty times as fast as the game at normal speed. */
function frame(now: number): void {
  owed = Math.min(4, owed + ((now - before) / 1000) * 20); before = now;
  if (running && owed >= 1) { for (; owed >= 1; owed--) passDay(); draw(); } else if (!running) owed = 0;
  requestAnimationFrame(frame);
}

/** The nearest region to the start that has this. */
function nearest(what: string): number {
  const { list } = spots(), start = list.find(({ id }) => id === world.starts[Number(value('start'))])!;
  return [...list].sort((a, b) => Math.hypot(a.x - start.x, a.y - start.y) - Math.hypot(b.x - start.x, b.y - start.y)).find(({ id }) => fullness(id, what) !== undefined)?.id ?? picked;
}
function example(name: string): void {
  begin();
  const [what, many] = { five: ['wood', 5], fifteen: ['wood', 15], quarry: ['stone', 20], field: ['soil', 0] }[name] as [string, number];
  picked = nearest(what); chosen = what; $<HTMLSelectElement>('show').value = what;
  if (what === 'soil') { farmed.add(picked); restFrom = 5 * YEAR; } else workers.set(depositsIn(world, picked).find((d) => d.resource === what)!.id, many);
  play(true); draw();
}

const options = (id: string, list: [string, string][], on: string): void => { $(id).innerHTML = list.map(([v, text]) => `<option value="${v}"${v === on ? ' selected' : ''}>${text}</option>`).join(''); };
options('show', Object.entries(NAMES), 'wood'); options('knows', KNOWS.map(([text], i) => [String(i), text]), '0'); options('start', [1, 2, 3, 4, 5].map((n) => [String(n - 1), String(n)]), '3');
for (const button of document.querySelectorAll<HTMLElement>('[data-try]')) button.onclick = () => example(button.dataset.try!);
$('play').onclick = () => { play(!running); }; $('year').onclick = () => { for (let i = 0; i < YEAR; i++) passDay(); draw(); };
$('again').onclick = () => { begin(); draw(); }; $('seed').onchange = $('start').onchange = () => { begin(); picked = world.starts[Number(value('start'))]!; draw(); };
$('knows').onchange = draw; $('show').onchange = () => { chosen = value('show'); draw(); };
$('deps').onclick = (event) => {
  const button = (event.target as HTMLElement).closest('button'); if (!button) return;
  if (button.dataset.what) { chosen = button.dataset.what; $<HTMLSelectElement>('show').value = chosen; }
  else { const id = Number(button.dataset.id); workers.set(id, Math.min(50, Math.max(0, (workers.get(id) ?? 0) + Number(button.dataset.by)))); chosen = world.deposits[id]!.resource; $<HTMLSelectElement>('show').value = chosen; }
  draw();
};
$('deps').onchange = (event) => { restFrom = Infinity; if ((event.target as HTMLInputElement).checked) farmed.add(picked); else farmed.delete(picked); chosen = 'soil'; $<HTMLSelectElement>('show').value = 'soil'; draw(); };
$('map').onclick = (event) => { const box = $('map').getBoundingClientRect(), px = (event.clientX - box.left) * devicePixelRatio, py = (event.clientY - box.top) * devicePixelRatio, { r, list } = spots(); const near = list.map((s) => ({ id: s.id, far: Math.hypot(s.x - px, s.y - py) })).sort((a, b) => a.far - b.far)[0]!; if (near.far <= r) { picked = near.id; if (fullness(picked, value('show')) !== undefined && sees(value('show'))) chosen = value('show'); draw(); } };
$('map').onkeydown = (event) => { const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -world.size.cols, ArrowDown: world.size.cols }[event.key]; if (!by) return; event.preventDefault(); if (shown().includes(picked + by)) { picked += by; draw(); } };
addEventListener('resize', draw); dark.onchange = draw;
begin(); picked = nearest('wood'); draw(); requestAnimationFrame(frame);
