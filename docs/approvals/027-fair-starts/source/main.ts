// The page of report 027. It runs the game's own map generator.
import type { GameMap, LandShape, MapSize, Site, Terrain } from '../../../../game/packages/mapgen/src/index.ts';
import { isWater, LAND_REGIONS, mainTerrain, PEOPLES } from '../../../../game/packages/mapgen/src/index.ts';
import { RESOURCES, startFacts } from '../../../../game/tools/src/homes.ts';
import { mapFacts, mapOf, mapPrint } from '../../../../game/tools/src/maps.ts';

const $ = <T extends Element = HTMLElement>(id: string): T => document.getElementById(id) as unknown as T;
type Pair = readonly [light: string, dark: string];
const GROUND: Record<Terrain, readonly [string, ...Pair]> = {
  plains: ['Plains', '#cfdfa6', '#74874f'], forest: ['Forest', '#83b062', '#456534'], hills: ['Hills', '#dccb98', '#8b7a52'],
  mountain: ['Mountains', '#958e82', '#aaa396'], desert: ['Desert', '#f2dfa0', '#b39c60'], wetland: ['Wetland', '#8cc2a2', '#3f7a68'],
  tundra: ['Tundra', '#eef2ec', '#c3cdc6'], lake: ['Lake', '#4f9bd0', '#5aa7dc'], sea: ['Sea', '#a5cbe6', '#1f3d55'],
};
const HEAT = { cold: ['Cold', '#8fb4dc', '#5f8cc0'], mild: ['Mild', '#a9cf9a', '#5f9460'], warm: ['Warm', '#f0cd78', '#b98f36'], tropical: ['Tropical', '#e08a5f', '#b95d38'] } as const;
const RAIN = { dry: ['Dry', '#ecd9a4', '#a48a4c'], medium: ['Some rain', '#a9cfc0', '#4f8a78'], wet: ['Much rain', '#4b93b8', '#2f6f96'] } as const;
const SIZES: Record<MapSize, string> = { small: 'Small', medium: 'Medium', large: 'Large', huge: 'Huge' };
const SHAPES: Record<LandShape, string> = { continent: 'One continent', continents: 'Several continents', islands: 'Islands' };
const SITES: Record<Site, string> = { fertileDelta: 'Fertile delta', mountainPass: 'Mountain pass', sacredGrove: 'Sacred grove' };
const NAMES = new Map(RESOURCES.map(({ id, name }) => [id, name]));
/** One mark for each kind of thing: a start, an independent people, a special site, a found resource. */
const MARKS = { start: ['#b3261e', '#ff8a7a'], people: ['#3b2a63', '#d9c8ff'], site: ['#0b5d6b', '#7be3f2'], find: ['#c2187a', '#ff7cc4'] } as const;
const mark = (kind: keyof typeof MARKS): string => MARKS[kind][dark.matches ? 1 : 0];
const EDGE = ['east', 'south-east', 'south-west', 'west', 'north-west', 'north-east'];
const WIDE = Math.sqrt(3);
const dark = matchMedia('(prefers-color-scheme: dark)');
const tone = (pair: readonly [string, string, string]): string => pair[dark.matches ? 2 : 1];

let map: GameMap;
let made = 0;
let picked = -1;
/** How far in, and which part of the map is in the middle, from 0 to 1. */
let zoom = 1, midX = 0.5, midY = 0.5;

const settings = () => ({ civilisations: Number($<HTMLSelectElement>('civs').value) || undefined!, landPerIndependent: Number($<HTMLSelectElement>('per').value), size: $<HTMLSelectElement>('size').value as MapSize, shape: $<HTMLSelectElement>('shape').value as LandShape });
const seed = (): number => { const box = $<HTMLInputElement>('seed'); if (!/^\d{1,9}$/.test(box.value)) box.value = '1'; return Number(box.value); };
const colour = (of: GameMap, id: number): string => {
  const land = of.regions[id]!, view = $<HTMLSelectElement>('view').value;
  if (isWater(land) || view === 'ground') return tone(GROUND[mainTerrain(land)]);
  return view === 'heat' ? tone(HEAT[land.temperature]) : tone(RAIN[land.rainfall]);
};

interface Place { r: number; x: number; y: number }
/** Draws a map. `at` says how large a region is and where the map's corner lies, in pixels. */
function paint(canvas: HTMLCanvasElement, of: GameMap, { r, x: left, y: top }: Place): void {
  const g = canvas.getContext('2d')!, { cols } = of.size;
  g.fillStyle = tone(GROUND.sea); g.fillRect(0, 0, canvas.width, canvas.height);
  const corners = [0, 1, 2, 3, 4, 5].map((i) => { const a = (Math.PI / 180) * (60 * i - 30); return [Math.cos(a), Math.sin(a)] as const; });
  const middle = (id: number): [number, number] => { const row = Math.trunc(id / cols); return [left + ((id % cols) + 0.5 + (row & 1) / 2) * WIDE * r, top + r * (1 + row * 1.5)]; };
  const seen = ([x, y]: [number, number]): boolean => x > -r && y > -r && x < canvas.width + r && y < canvas.height + r;
  const grid = r > 9 * devicePixelRatio;
  for (const { id } of of.regions) {
    const at = middle(id);
    if (!seen(at) || mainTerrain(of.regions[id]!) === 'sea') continue;
    g.fillStyle = colour(of, id); g.beginPath();
    for (const [x, y] of corners) g.lineTo(at[0] + x * (r + (grid ? -0.6 : 0.4)), at[1] + y * (r + (grid ? -0.6 : 0.4)));
    g.fill();
  }
  g.strokeStyle = dark.matches ? '#7fc4f0' : '#2a6fb0'; g.lineWidth = Math.max(0.7 * devicePixelRatio, r * 0.2); g.lineCap = 'round'; g.beginPath();
  for (const { id, rivers } of of.regions) {
    const at = middle(id);
    if (rivers.length > 0 && seen(at)) for (const edge of rivers.filter((side) => side < 3)) {
      const [a, b] = [corners[edge]!, corners[(edge + 1) % 6]!];
      g.moveTo(at[0] + a[0] * r, at[1] + a[1] * r); g.lineTo(at[0] + b[0] * r, at[1] + b[1] * r);
    }
  }
  g.stroke();
  // Marks keep a size that can be seen, also on a small picture of a large world.
  const big = canvas.id === 'map', unit = Math.max(r, (big ? 6.5 : 4) * devicePixelRatio), back = dark.matches ? '#121815' : '#fff';
  const shape = (id: number, size: number, fill: string, sides: number): [number, number] | undefined => {
    const at = middle(id);
    if (!seen(at)) return undefined;
    g.beginPath();
    if (sides === 0) g.arc(at[0], at[1], size, 0, 7); else for (let i = 0; i < sides; i++) g.lineTo(at[0] + size * Math.sin((i * 2 * Math.PI) / sides), at[1] - size * Math.cos((i * 2 * Math.PI) / sides));
    g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = back; g.lineWidth = Math.max(1, unit * 0.16); g.stroke();
    return at;
  };
  const find = $<HTMLSelectElement>('find').value;
  if (find) for (const land of of.regions) if (land.resources.includes(find)) shape(land.id, unit * 0.62, mark('find'), 0);
  if (!find || !big) {
    if (big) for (const land of of.regions) if (land.site) shape(land.id, unit * 0.85, mark('site'), 3);
    for (const id of of.independents) shape(id, unit * (big ? 0.72 : 0.6), mark('people'), 4);
  }
  of.starts.forEach((id, i) => {
    const size = Math.max(unit * 1.1, (big ? 11 : 6) * devicePixelRatio), at = shape(id, size, mark('start'), 0);
    if (!at || !big) return;
    g.font = `700 ${size * 1.2}px Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = back; g.fillText(String(i + 1), at[0], at[1] + size * 0.07); g.textBaseline = 'alphabetic';
  });
  if (!big) return;
  const far = of.overseas.map(middle), x = far.reduce((sum, p) => sum + p[0], 0) / far.length, y = Math.min(...far.map((p) => p[1]));
  g.font = `600 ${14 * devicePixelRatio}px Inter, sans-serif`; g.textAlign = 'center'; g.fillStyle = dark.matches ? '#e4ece8' : '#1d2622';
  const half = g.measureText('Across the ocean').width / 2 + 6;
  g.strokeStyle = tone(GROUND.sea); g.lineWidth = 4 * devicePixelRatio; g.lineJoin = 'round';
  if (x > 0 && x < canvas.width) for (const write of ['strokeText', 'fillText'] as const) g[write]('Across the ocean', Math.min(canvas.width - half, Math.max(half, x)), y - r - 8 * devicePixelRatio);
  if (picked >= 0) {
    const at = middle(picked); g.strokeStyle = dark.matches ? '#fff' : '#12221c'; g.lineWidth = 2.5 * devicePixelRatio; g.beginPath();
    for (const [cx, cy] of corners) g.lineTo(at[0] + cx * r, at[1] + cy * r);
    g.closePath(); g.stroke();
  }
}

/** The whole map fits at zoom 1. */
function place(): Place {
  const { width, height } = $<HTMLCanvasElement>('map'), { cols, rows } = map.size;
  const r = Math.min(width / ((cols + 0.5) * WIDE), height / (rows * 1.5 + 0.5)) * zoom, w = (cols + 0.5) * WIDE * r, h = (rows * 1.5 + 0.5) * r;
  const keep = (middle: number, whole: number, view: number): number => (whole <= view ? 0.5 : Math.min(1 - view / 2 / whole, Math.max(view / 2 / whole, middle)));
  midX = keep(midX, w, width); midY = keep(midY, h, height);
  return { r, x: width / 2 - midX * w, y: height / 2 - midY * h };
}

function draw(): void {
  const canvas = $<HTMLCanvasElement>('map'), box = canvas.getBoundingClientRect();
  if (box.width === 0) return;
  canvas.width = Math.round(box.width * devicePixelRatio); canvas.height = Math.round(box.height * devicePixelRatio);
  paint(canvas, map, place());
}

const rows = (list: [string, string][]): string => list.map(([term, text]) => `<div><dt>${term}</dt><dd>${text}</dd></div>`).join('');
const count = (n: number): string => n.toLocaleString('en');

function facts(): void {
  const found = $<HTMLSelectElement>('find').value;
  const { lands, lakes, rivers, ocean } = mapFacts(map), home = lands.slice();
  home.splice(home.indexOf(map.overseas.length), 1);
  $('facts').innerHTML = rows([
    ['Land', `${count(LAND_REGIONS[settings().size])} regions of ${count(map.regions.length)}`],
    ['Lands', home.length === 1 ? `One of ${count(home[0]!)} regions` : `${home.length}, from ${count(home.at(-1)!)} to ${count(home[0]!)} regions`],
    ['Overseas', `${map.overseas.length} regions, at least ${ocean} regions of sea away`],
    ['Rivers', `${rivers}, and ${lakes.length} lakes`],
    ['Independent', `${map.independents.length} small peoples`],
    ['Special sites', `${map.regions.filter(({ site }) => site).length}`],
    ...(found ? [['Found', `${NAMES.get(found)} in ${map.regions.filter((land) => land.resources.includes(found)).length} regions`] as [string, string]] : []),
    ['Made in', `${made.toFixed(0)} ms on this device`], ['Fingerprint', mapPrint(map)],
  ]);
}

/** Steps on foot from every start, measured by the test's own code. */
function starts(): void {
  const list = startFacts(map), tin = list.map((start) => start.tin);
  $('starts').innerHTML = `<thead><tr><th></th><th>Wood</th><th>Stone</th><th>Clay</th><th>Grain</th><th>Food</th><th>Tin</th></tr></thead><tbody>${list.map(({ region, wood, stone, clay, grain, food, tin: far }, i) => `<tr><td><button data-id="${region}" aria-label="Show start ${i + 1}">${i + 1}</button></td>${[wood, stone, clay, grain, food, far].map((n) => `<td>${n}</td>`).join('')}</tr>`).join('')}</tbody><caption>Steps on foot. 0 is in the start itself. Tin is ${Math.min(...tin) === Math.max(...tin) ? `${tin[0]}` : `${Math.min(...tin)} or ${Math.max(...tin)}`} steps from everybody.</caption>`;
  for (const button of $('starts').querySelectorAll('button')) button.onclick = () => { picked = Number(button.dataset.id); const { cols, rows: down } = map.size; zoom = Math.max(zoom, 3); midX = (picked % cols) / cols; midY = Math.trunc(picked / cols) / down; draw(); card(); };
}

function card(): void {
  const land = map.regions[picked];
  if (!land) { $('card').textContent = 'Choose any region on the map.'; return; }
  const water = isWater(land);
  $('card').innerHTML = rows([
    ...(map.starts.includes(picked) ? [['Home', `Start of people ${map.starts.indexOf(picked) + 1}`] as [string, string]] : map.independents.includes(picked) ? [['Home', 'A small independent people'] as [string, string]] : []),
    ...(land.site ? [['Special site', SITES[land.site]] as [string, string]] : []),
    ['Resources', land.resources.map((id) => NAMES.get(id)).join(', ') || 'None'],
    ['Ground', land.mix.map(({ terrain, share }) => `${GROUND[terrain][0]} ${share / 10}%`).join(', ')],
    ['Climate', `${HEAT[land.temperature][0]}, ${RAIN[land.rainfall][0].toLowerCase()}`],
    ...(water ? [] : [['River', land.rivers.length > 0 ? `Along its ${land.rivers.map((edge) => EDGE[edge]).join(', ')} side` : 'None'], ['Coast', land.coast ? 'Yes' : 'No'], ['Overseas', map.overseas.includes(picked) ? 'Yes' : 'No']] as [string, string][]),
    ['Region', `${land.id}, column ${land.col}, row ${land.row}`],
  ]);
}

function key(): void {
  const view = $<HTMLSelectElement>('view').value, water = [GROUND.lake, GROUND.sea];
  const list = view === 'ground' ? Object.values(GROUND) : [...Object.values(view === 'heat' ? HEAT : RAIN), ...water];
  $('key').innerHTML = list.map((pair) => `<span><i style="background:${tone(pair)}"></i>${pair[0]}</span>`).join('') + `<span><i style="background:${dark.matches ? '#7fc4f0' : '#2a6fb0'};height:4px;vertical-align:3px"></i>River</span>` + ([['start', 'Start', '<circle cx="8" cy="8" r="7"/>'], ['people', 'Independent people', '<path d="M8 1l7 7-7 7-7-7z"/>'], ['site', 'Special site', '<path d="M8 1l7 13H1z"/>'], ['find', 'What you find', '<circle cx="8" cy="8" r="5"/>']] as const).map(([kind, text, path]) => `<span><svg viewBox="0 0 16 16" fill="${mark(kind)}">${path}</svg>${text}</span>`).join('');
}

function make(): void {
  const number = seed(), start = performance.now();
  map = mapOf(settings(), number); made = performance.now() - start;
  picked = -1; zoom = 1;
  show(false); facts(); starts(); card();
}

/** One map, or twelve small ones from the same world number on. */
function show(many: boolean): void {
  $('box').hidden = $('side').hidden = many; $('many').hidden = !many; document.body.classList.toggle('all', many); $('twelve').textContent = many ? 'Show one' : 'Show 12 at once';
  key();
  if (!many) { draw(); return; }
  const first = seed();
  $('many').replaceChildren(...Array.from({ length: 12 }, (_, i) => {
    const button = document.createElement('button'), canvas = document.createElement('canvas'), one = mapOf(settings(), first + i);
    const r = (320 * devicePixelRatio) / ((one.size.cols + 0.5) * WIDE);
    canvas.width = 320 * devicePixelRatio; canvas.height = Math.round((one.size.rows * 1.5 + 0.5) * r);
    paint(canvas, one, { r, x: 0, y: 0 });
    button.append(canvas, `World ${first + i}`); button.onclick = () => { $<HTMLInputElement>('seed').value = String(first + i); make(); };
    return button;
  }));
}

const isMany = (): boolean => !$('many').hidden;
const options = (id: string, list: Record<string, string>, on: string): void => { $(id).innerHTML = Object.entries(list).map(([value, text]) => `<option value="${value}"${value === on ? ' selected' : ''}>${text}</option>`).join(''); };
options('size', SIZES, 'medium'); options('shape', SHAPES, 'continent'); options('view', { ground: 'Ground', heat: 'Temperature', rain: 'Rain' }, 'ground');
options('per', { 25: 'One per 25', 50: 'One per 50', 100: 'One per 100' }, '50');
const byName = [...RESOURCES].filter(({ places }) => places.length > 0).sort((a, b) => (a.name < b.name ? -1 : 1));
options('find', { '': 'Peoples and sites', ...Object.fromEntries(byName.map(({ id, name }) => [id, name])) }, '');
const peoples = (): void => { const most = PEOPLES[$<HTMLSelectElement>('size').value as MapSize]; options('civs', Object.fromEntries(Array.from({ length: most }, (_, i) => [i + 1, String(i + 1)])), String(most)); };
peoples();
$('find').onchange = () => { facts(); show(isMany()); };
for (const id of ['size', 'shape', 'seed', 'civs', 'per']) $(id).onchange = () => { if (id === 'size') peoples(); const many = isMany(); make(); if (many) show(true); };
$('next').onclick = () => { const many = isMany(); $<HTMLInputElement>('seed').value = String(seed() + (many ? 12 : 1)); make(); if (many) show(true); };
$('twelve').onclick = () => show(!isMany());
$('view').onchange = () => show(isMany());

const canvas = $<HTMLCanvasElement>('map');
const zoomBy = (by: number): void => { zoom = Math.min(8, Math.max(1, zoom * by)); draw(); };
$('in').onclick = () => zoomBy(1.6); $('out').onclick = () => zoomBy(1 / 1.6);
canvas.addEventListener('wheel', (event) => { event.preventDefault(); zoomBy(event.deltaY < 0 ? 1.2 : 1 / 1.2); }, { passive: false });
let held: { x: number; y: number; midX: number; midY: number; moved: boolean } | undefined;
canvas.onpointerdown = (event) => { canvas.setPointerCapture(event.pointerId); held = { x: event.clientX, y: event.clientY, midX, midY, moved: false }; };
canvas.onpointermove = (event) => {
  if (!held) return;
  const dx = event.clientX - held.x, dy = event.clientY - held.y;
  if (!held.moved && Math.hypot(dx, dy) < 6) return;
  held.moved = true;
  const { r } = place();
  midX = held.midX - (dx * devicePixelRatio) / ((map.size.cols + 0.5) * WIDE * r); midY = held.midY - (dy * devicePixelRatio) / ((map.size.rows * 1.5 + 0.5) * r);
  draw();
};
canvas.onpointerup = (event) => {
  if (held && !held.moved) {
    const box = canvas.getBoundingClientRect(), { r, x, y } = place(), px = (event.clientX - box.left) * devicePixelRatio - x, py = (event.clientY - box.top) * devicePixelRatio - y;
    // The nearest centre is the region pointed at.
    let best = Infinity; picked = -1;
    const near = Math.round((py / r - 1) / 1.5);
    for (let row = Math.max(0, near - 1); row <= Math.min(map.size.rows - 1, near + 1); row++) {
      const col = Math.round(px / (WIDE * r) - 0.5 - (row & 1) / 2);
      if (col < 0 || col >= map.size.cols) continue;
      const gap = Math.hypot(px - (col + 0.5 + (row & 1) / 2) * WIDE * r, py - r * (1 + row * 1.5));
      if (gap < best && gap <= r) { best = gap; picked = row * map.size.cols + col; }
    }
    draw(); card();
  }
  held = undefined;
};
canvas.onpointercancel = () => { held = undefined; };
canvas.onkeydown = (event) => {
  const [x, y] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key] ?? [0, 0];
  if (event.key === '+' || event.key === '=') zoomBy(1.6); else if (event.key === '-') zoomBy(1 / 1.6);
  else if (x || y) { event.preventDefault(); midX += (x! * 0.15) / zoom; midY += (y! * 0.15) / zoom; draw(); }
};
addEventListener('resize', () => draw()); dark.onchange = () => show(isMany());
make();
