// The page of report 029. The world and everything a people sees, remembers and may be told are the game's own code.
// Only the camps, the walking scout and the buttons are this page's: those are later steps of the game.
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json';
import { distance, neighbourIds } from '../../../../game/packages/hex/src/index.ts';
import type { Terrain } from '../../../../game/packages/mapgen/src/index.ts';
import { isWater, mainTerrain } from '../../../../game/packages/mapgen/src/index.ts';
import type { World } from '../../../../game/packages/sim/src/index.ts';
import { createSettlement, createWorld, FOG, hashWorld, lookAround, reveal, step, TICKS_PER_DAY, toNumber, updateSight, viewRegion } from '../../../../game/packages/sim/src/index.ts';

const $ = <T extends Element = HTMLElement>(id: string): T => document.getElementById(id) as unknown as T;
const data = loadGameData(gameData), dark = matchMedia('(prefers-color-scheme: dark)'), narrow = matchMedia('(max-width: 820px)'), WIDE = Math.sqrt(3);
const GROUND: Record<Terrain, readonly [string, string, string]> = {
  plains: ['Plains', '#cfdfa6', '#74874f'], forest: ['Forest', '#83b062', '#456534'], hills: ['Hills', '#dccb98', '#8b7a52'],
  mountain: ['Mountains', '#958e82', '#aaa396'], desert: ['Desert', '#f2dfa0', '#b39c60'], wetland: ['Wetland', '#8cc2a2', '#3f7a68'],
  tundra: ['Tundra', '#eef2ec', '#c3cdc6'], lake: ['Lake', '#4f9bd0', '#5aa7dc'], sea: ['Sea', '#a5cbe6', '#1f3d55'],
};
/** The fog of mockup 0.1, and one colour for each of the two peoples. */
const HIDDEN = ['', '#e8ebe8', '#1e2421'], PEOPLE = [['', '#b3261e', '#ff9b8f'], ['', '#4b3bb0', '#b8adff']], NAMES = ['Your people', 'The other people'];

let world: World, homes: [number, number], day = 0, picked = 0, walk: number[] = [];
const eyes = (): number => Number($<HTMLSelectElement>('eyes').value);
const cell = (id: number) => world.regions[id]!;
/** The regions shown: a window with both camps in it. */
function frame(): { cols: number; rows: number; col: number; row: number } {
  const [a, b] = homes.map(cell), [cols, rows] = narrow.matches ? [19, 21] : [27, 17];
  const fit = (middle: number, many: number, all: number): number => Math.max(0, Math.min(all - many, Math.round(middle - many / 2)));
  return { cols, rows, col: fit((a!.col + b!.col) / 2, cols, world.size.cols), row: fit((a!.row + b!.row) / 2, rows, world.size.rows) };
}
const shown = (): number[] => { const f = frame(); return world.regions.filter((r) => r.col >= f.col && r.col < f.col + f.cols && r.row >= f.row && r.row < f.row + f.rows).map(({ id }) => id); };

function begin(): void {
  const box = $<HTMLInputElement>('seed'); if (!/^\d{1,9}$/.test(box.value)) box.value = '6';
  world = createWorld({ seed: Number(box.value), civilisations: 3, size: 'small' }, data);
  // People 0 and 1 of the page are the two starts that lie closest together.
  const pairs = [[0, 1], [0, 2], [1, 2]].map(([a, b]) => [world.starts[a!]!, world.starts[b!]!] as [number, number]);
  homes = pairs.sort((p, q) => distance(cell(p[0]), cell(p[1])) - distance(cell(q[0]), cell(q[1])))[0]!;
  homes.forEach((region, civ) => { world.settlements.push(createSettlement(civ, civ, region)); cell(region).owner = civ; });
  day = 0; walk = []; picked = homes[0]; $<HTMLInputElement>('share').checked = $<HTMLInputElement>('ore').checked = false; $<HTMLSelectElement>('eyes').value = '0';
  updateSight(world, data);
}
/** One day. The scout takes a step first, and looks around at once. */
function passDay(): void {
  const next = walk.shift(), scout = world.movers[0];
  if (next !== undefined && scout) { scout.region = next; lookAround(world, 0, next, data.defaults.sight.scout); }
  for (let i = 0; i < TICKS_PER_DAY; i++) step(world, data);
  day++;
}
/** The shortest way over land, or none. */
function way(from: number, to: number): number[] {
  const before = new Map([[from, from]]), list = [from];
  for (const id of list) for (const near of neighbourIds(world.size, id)) if (!before.has(near) && !isWater(cell(near))) { before.set(near, id); list.push(near); }
  if (!before.has(to)) return [];
  const path: number[] = []; for (let id = to; id !== from; id = before.get(id)!) path.unshift(id); return path;
}
function send(to: number): boolean {
  if (world.movers.length === 0) world.movers.push({ id: 0, civ: 0, kind: 'scout', region: homes[0] });
  walk = way(world.movers[0]!.region, to); return walk.length > 0;
}
const share = (on: boolean): void => { $<HTMLInputElement>('share').checked = on; world.civilisations[0]!.mapsFrom = on ? [1] : []; world.civilisations[1]!.mapsFrom = on ? [0] : []; updateSight(world, data); };
const ore = (on: boolean): void => { $<HTMLInputElement>('ore').checked = on; for (const people of world.civilisations) people.technologies = on ? ['prospecting'] : []; };
const coasts = (): void => reveal(world, 0, world.regions.filter(({ coast }) => coast).map(({ id }) => id));
/** Takes a region for the people whose eyes are used, or lets it go. */
function hold(): void { const region = cell(picked), civ = Math.max(0, eyes()); region.owner = region.owner === civ ? null : civ; updateSight(world, data); }

function spots(): { r: number; list: { id: number; x: number; y: number }[] } {
  const { width, height } = $<HTMLCanvasElement>('map'), f = frame(), r = Math.min(width / ((f.cols + 0.5) * WIDE), height / (f.rows * 1.5 + 0.5));
  const left = (width - (f.cols + 0.5) * WIDE * r) / 2, top = (height - (f.rows * 1.5 + 0.5) * r) / 2;
  return { r, list: shown().map((id) => ({ id, x: left + (cell(id).col - f.col + 0.5 + (cell(id).row & 1) / 2) * WIDE * r, y: top + ((cell(id).row - f.row) * 1.5 + 1) * r })) };
}
function drawMap(): void {
  const canvas = $<HTMLCanvasElement>('map'), box = canvas.getBoundingClientRect(), one = devicePixelRatio; canvas.width = box.width * one; canvas.height = box.height * one;
  const g = canvas.getContext('2d')!, { r, list } = spots(), mode = dark.matches ? 2 : 1, civ = eyes(), fogOf = (id: number): number => (civ < 0 ? FOG.visible : cell(id).fog[civ]!);
  g.fillStyle = HIDDEN[mode]!; g.fillRect(0, 0, canvas.width, canvas.height); g.textAlign = 'center'; g.textBaseline = 'middle';
  const corner = (x: number, y: number, i: number, size: number): [number, number] => { const a = (Math.PI / 180) * (60 * i - 30); return [x + Math.cos(a) * size, y + Math.sin(a) * size]; };
  const hex = (x: number, y: number, size: number): void => { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(...corner(x, y, i, size)); g.closePath(); };
  const inside = new Set(list.map(({ id }) => id));
  for (const { id, x, y } of list) {
    if (fogOf(id) === FOG.unknown) { hex(x, y, r * 0.2); g.fillStyle = mode === 2 ? '#2f3935' : '#d5dad6'; g.fill(); continue; }
    g.fillStyle = GROUND[mainTerrain(cell(id))][mode]!; hex(x, y, r - one / 2); g.fill();
    if (fogOf(id) === FOG.seen) { g.globalAlpha = 0.62; g.fillStyle = HIDDEN[mode]!; hex(x, y, r); g.fill(); g.globalAlpha = 1; g.strokeStyle = mode === 2 ? '#44504a' : '#b9c2bc'; g.lineWidth = one; hex(x, y, r - one / 2); g.stroke(); }
  }
  // Lines: around what is in sight, and around held land. Neighbours come in edge order, so ask by place.
  for (const { id, x, y } of list) {
    if (fogOf(id) !== FOG.visible) continue;
    const { col, row } = cell(id), odd = row & 1, sides: [number, number][] = [[col + 1, row], [col + odd, row + 1], [col + odd - 1, row + 1], [col - 1, row], [col + odd - 1, row - 1], [col + odd, row - 1]];
    sides.forEach(([c, w], i) => {
      const other = c < 0 || w < 0 || c >= world.size.cols || w >= world.size.rows ? -1 : w * world.size.cols + c;
      const edge = (size: number, width: number, colour: string): void => { g.beginPath(); g.moveTo(...corner(x, y, i, size)); g.lineTo(...corner(x, y, i + 1, size)); g.strokeStyle = colour; g.lineWidth = width; g.lineCap = 'round'; g.stroke(); };
      if (civ >= 0 && inside.has(other) && fogOf(other) !== FOG.visible) edge(r, 2.5 * one, mode === 2 ? '#e4ece8' : '#1d2622');
      const owner = cell(id).owner; if (owner !== null && cell(other)?.owner !== owner) edge(r * 0.8, 3 * one, PEOPLE[owner]![mode]!);
    });
  }
  const sees = (id: number): boolean => fogOf(id) === FOG.visible, dot = (id: number, text: string, colour: string): void => {
    const at = list.find((s) => s.id === id); if (!at || !sees(id)) return;
    g.beginPath(); g.arc(at.x, at.y, r * 0.5, 0, 7); g.fillStyle = colour; g.fill(); g.strokeStyle = mode === 2 ? '#121815' : '#fff'; g.lineWidth = 1.5 * one; g.stroke();
    g.font = `600 ${Math.max(11 * one, r * 0.72)}px Inter, sans-serif`; g.lineWidth = 3.5 * one; g.lineJoin = 'round'; g.strokeText(text, at.x, at.y - r * 1.25); g.fillStyle = mode === 2 ? '#e4ece8' : '#1d2622'; g.fillText(text, at.x, at.y - r * 1.25);
  };
  homes.forEach((id, who) => dot(id, who === 0 ? 'Your camp' : 'Their camp', PEOPLE[who]![mode]!));
  const scout = world.movers[0]; if (scout && !homes.includes(scout.region)) dot(scout.region, 'Scout', mode === 2 ? '#f0b95c' : '#8a5710');
  const at = list.find(({ id }) => id === picked); if (at) { hex(at.x, at.y, r); g.strokeStyle = mode === 2 ? '#fff' : '#12221c'; g.lineWidth = 3 * one; g.setLineDash([4 * one, 3 * one]); g.stroke(); g.setLineDash([]); }
}
function drawSide(): void {
  const civ = eyes(), count = (fog: number): number => world.regions.filter((r) => r.fog[Math.max(0, civ)] === fog).length;
  $('count').innerHTML = civ < 0 ? '<div><b>All</b><span>no fog</span></div>' : `<div><b>${count(FOG.visible)}</b><span>in sight</span></div><div><b>${count(FOG.seen)}</b><span>remembered</span></div><div><b>${count(FOG.unknown).toLocaleString('en')}</b><span>unknown</span></div>`;
  $('day').textContent = `Day ${day + 1}`;
  const view = viewRegion(civ < 0 ? { ...world, regions: world.regions.map((r) => ({ ...r, fog: [2, 2, 2] })) } : world, Math.max(0, civ), picked, data), name = (id: string): string => data.resources.find((r) => r.id === id)!.name.toLowerCase();
  const line = (what: string, is: string): string => `<div><dt>${what}</dt><dd>${is}</dd></div>`;
  $('state').textContent = !view ? 'Unknown: nothing is told' : view.now ? 'In sight now' : 'Remembered: the land, but not today';
  $('told').innerHTML = !view ? '' : line('Ground', view.land.mix.map(({ terrain, share }) => `${GROUND[terrain][0]} ${share / 10}%`).join(', ')) + line('What lies here', view.land.resources.map(name).join(', ') || 'Nothing') + line('Held by', view.now ? (view.now.owner === null ? 'Nobody' : NAMES[view.now.owner]!) : 'Not known') + line('Left today', view.now ? view.now.deposits.map((d) => `${toNumber(d.left).toLocaleString('en')} ${name(d.resource)}`).join(', ') || 'Nothing that runs down' : 'Not known');
  $<HTMLButtonElement>('hold').disabled = !view?.now || isWater(cell(picked)) || (view.now.owner ?? Math.max(0, civ)) !== Math.max(0, civ); $<HTMLButtonElement>('send').disabled = isWater(cell(picked)) && Boolean(view); $('hold').textContent = cell(picked).owner === Math.max(0, civ) ? 'Let it go' : 'Hold this land';
}
const draw = (): void => { drawMap(); drawSide(); };

let before = 0;
/** Four days a second while a scout walks. */
function tick(now: number): void { if (walk.length > 0 && now - before > 250) { before = now; passDay(); draw(); } requestAnimationFrame(tick); }
function example(name: string): void {
  begin();
  if (name === 'scout' || name === 'back') { send(homes[1]); if (name === 'back') { while (walk.length > 0) passDay(); send(homes[0]); } picked = homes[1]; }
  if (name === 'land') { const [col, row] = [cell(homes[0]).col, cell(homes[0]).row]; for (const r of world.regions) if (!isWater(r) && r.owner === null && distance(r, { col, row }) <= 3) r.owner = 0; updateSight(world, data); }
  if (name === 'share') { share(true); picked = homes[1]; }
  if (name === 'coast') coasts();
  draw();
}
Object.assign(globalThis, { alive: {
  /** For the report's own checks: days without waiting, and the fingerprint of a world with camps, scouts and shared maps. */
  days: (n: number) => { for (let i = 0; i < n; i++) passDay(); draw(); }, left: () => walk.length, homes: () => homes, pick: (id: number) => { picked = id; draw(); }, spot: (id: number) => { const s = spots().list.find((one) => one.id === id)!; return [s.x / devicePixelRatio, s.y / devicePixelRatio]; },
  print: (seed: number) => { const w = createWorld({ seed, civilisations: 3, size: 'small' }, data); w.starts.forEach((region, civ) => { w.settlements.push(createSettlement(civ, civ, region)); w.movers.push({ id: civ, civ, kind: 'scout', region }); w.civilisations[civ]!.mapsFrom = [(civ + 1) % 3].filter((o) => o !== civ); }); for (let i = 0; i < 30; i++) { for (const m of w.movers) { const near = neighbourIds(w.size, m.region); m.region = near[(i * 7 + m.id) % near.length]!; } for (let t = 0; t < TICKS_PER_DAY; t++) step(w, data); } return hashWorld(w); },
} });
for (const button of document.querySelectorAll<HTMLElement>('[data-try]')) button.onclick = () => example(button.dataset.try!);
$('next').onclick = () => { passDay(); draw(); }; $('eyes').onchange = draw; $('seed').onchange = () => { begin(); draw(); };
$('share').onchange = () => { share($<HTMLInputElement>('share').checked); draw(); }; $('ore').onchange = () => { ore($<HTMLInputElement>('ore').checked); draw(); };
$('send').onclick = () => { $('note').textContent = send(picked) ? '' : 'No way there on foot.'; draw(); }; $('hold').onclick = () => { hold(); draw(); };
$('map').onclick = (event) => { const box = $('map').getBoundingClientRect(), px = (event.clientX - box.left) * devicePixelRatio, py = (event.clientY - box.top) * devicePixelRatio, { r, list } = spots(); const near = list.map((s) => ({ id: s.id, far: Math.hypot(s.x - px, s.y - py) })).sort((a, b) => a.far - b.far)[0]!; if (near.far <= r) { picked = near.id; $('note').textContent = ''; draw(); } };
$('map').onkeydown = (event) => { const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -world.size.cols, ArrowDown: world.size.cols }[event.key]; if (!by) return; event.preventDefault(); if (shown().includes(picked + by)) { picked += by; draw(); } };
addEventListener('resize', draw); dark.onchange = draw;
begin(); draw(); requestAnimationFrame(tick);
