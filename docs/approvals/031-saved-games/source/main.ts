// The page of report 031. The world, the save file and every message about a file are the game's own code.
// Only the camps, the walking scouts, the woodcutters and the buttons are this page's: those are later steps of the game.
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json';
import { fnv1a64Bytes } from '../../../../game/packages/data/src/hash.ts';
import { neighbourIds } from '../../../../game/packages/hex/src/index.ts';
import type { MapSize, Terrain } from '../../../../game/packages/mapgen/src/index.ts';
import { isWater, mainTerrain, PEOPLES } from '../../../../game/packages/mapgen/src/index.ts';
import type { World } from '../../../../game/packages/sim/src/index.ts';
import { createSettlement, createWorld, depositsIn, FOG, fx, GAME_VERSION, hashWorld, loadWorld, lookAround, rng, SaveError, saveWorld, step, takeFrom, TICKS_PER_DAY, toNumber, updateSight } from '../../../../game/packages/sim/src/index.ts';

const $ = <T extends Element = HTMLElement>(id: string): T => document.getElementById(id) as unknown as T;
const data = loadGameData(gameData), dark = matchMedia('(prefers-color-scheme: dark)'), WIDE = Math.sqrt(3);
const GROUND: Record<Terrain, readonly [string, string]> = {
  plains: ['#cfdfa6', '#74874f'], forest: ['#83b062', '#456534'], hills: ['#dccb98', '#8b7a52'], mountain: ['#958e82', '#aaa396'], desert: ['#f2dfa0', '#b39c60'],
  wetland: ['#8cc2a2', '#3f7a68'], tundra: ['#eef2ec', '#c3cdc6'], lake: ['#4f9bd0', '#5aa7dc'], sea: ['#a5cbe6', '#1f3d55'],
};

let world: World, file: Uint8Array | undefined, savedOn = 0, busy = false, loads = 0;
/** The fingerprint of each day: the first time it was played, and the last time after loading. */
let days = new Map<number, { first: string; again?: string }>();
const day = (): number => world.tick / TICKS_PER_DAY + 1;
const cell = (id: number) => world.regions[id]!;

function begin(): void {
  const box = $<HTMLInputElement>('seed'), size = $<HTMLSelectElement>('size').value as MapSize;
  if (!/^\d{1,9}$/.test(box.value)) box.value = '6';
  world = createWorld({ seed: Number(box.value), civilisations: PEOPLES[size], size }, data);
  world.starts.forEach((region, civ) => {
    world.settlements.push(createSettlement(civ, civ, region)); cell(region).owner = civ;
    for (let i = 0; i < 4; i++) world.movers.push({ id: world.movers.length, civ, kind: 'scout', region });
  });
  updateSight(world, data);
  file = undefined; loads = 0; days = new Map(); note(); say('A new world. Play a few days, then save it.'); tell('');
}
/** One step on the shortest way to land that borders on something its people never saw. */
function towardUnknown(civ: number, from: number, luck: rng.RngStream): number {
  const first = new Map([[from, from]]), list = [from];
  for (const id of list) {
    const around = neighbourIds(world.size, id);
    if (id !== from && around.some((next) => cell(next).fog[civ] === FOG.unknown)) return first.get(id)!;
    for (const next of rng.shuffle(luck, around)) if (!first.has(next) && !isWater(cell(next))) { first.set(next, id === from ? next : first.get(id)!); list.push(next); }
  }
  return from;
}
/** One day. Everything the page adds is decided by the world alone, so a loaded world goes the same way. */
function passDay(): void {
  const luck = rng.createStream(world.seed, `scouts ${world.tick}`);
  for (const scout of world.movers) {
    scout.region = towardUnknown(scout.civ, scout.region, luck);
    lookAround(world, scout.civ, scout.region, data.defaults.sight.scout);
  }
  for (const id of near()) for (const wood of depositsIn(world, id)) if (wood.resource === 'wood') takeFrom(wood, fx(9));
  for (let i = 0; i < TICKS_PER_DAY; i++) step(world, data);
  note();
}
/** The first camp and the regions around it. Its woodcutters work there. */
const near = (): number[] => [world.starts[0]!, ...neighbourIds(world.size, world.starts[0]!)];
function note(): void {
  const print = hashWorld(world), held = days.get(day());
  if (!held) days.set(day(), { first: print }); else if (loads > 0) held.again = print;
}

const kb = (bytes: number): string => `${Math.round(bytes / 1024)} KB`, pretty = (print: string): string => print.replace(/(.{4})(?=.)/g, '$1 ');
const say = (text: string, good = false): void => { $('verdict').textContent = text; $('verdict').className = good ? 'same' : ''; };
const tell = (text: string): void => { $('refused').textContent = text; $('refused').hidden = !text; };

async function save(): Promise<void> {
  file = await saveWorld(world, data); savedOn = day(); say(`Saved on day ${savedOn}.`); tell('');
}
async function load(from: Uint8Array): Promise<void> {
  try {
    world = await loadWorld(from, data); loads++; note(); tell('');
    const same = days.get(day())!.first === hashWorld(world);
    say(same ? `Back on day ${day()}, exactly as it was saved.` : 'This is not the world that was saved.', same);
  } catch (error) {
    if (!(error instanceof SaveError)) throw error;
    tell(error.message); say(`Your world is still here, on day ${day()}.`);
  }
}
async function play(many: number): Promise<void> {
  tell('');
  for (let i = 0; i < many; i++) { passDay(); if (!quick) { draw(); await new Promise((next) => setTimeout(next, 90)); } }
  const held = days.get(day())!;
  say(!held.again ? `Day ${day()}, played for the first time.` : held.again === held.first ? `Day ${day()} is exactly the same as the first time.` : `Day ${day()} is different from the first time.`, held.again === held.first);
}
/** A copy that says another version made it, signed as that version would. */
function from(version: string): Uint8Array {
  const parts = [...String.fromCharCode(...file!.subarray(0, 200)).matchAll(/\n/g)].map(({ index }) => index), text = JSON.stringify({ ...JSON.parse(String.fromCharCode(...file!.subarray(parts[1]! + 1, parts[2]))), game: version });
  const rest = new Uint8Array([...new TextEncoder().encode(`${text}\n`), ...file!.subarray(parts[2]! + 1)]);
  return new Uint8Array([...new TextEncoder().encode(`ALIVE save\n${fnv1a64Bytes(rest)}\n`), ...rest]);
}
const damaged = (): Uint8Array => { const copy = file!.slice(), at = copy.length >> 1; copy[at] = copy[at]! ^ 1; return copy; };
const DO: Record<string, () => Promise<void>> = {
  save, play: () => play(10), load: () => load(file!),
  damaged: () => load(damaged()), half: () => load(file!.subarray(0, file!.length >> 1)), older: () => load(from('0.1.0')), newer: () => load(from('0.3.0')), other: () => load(new TextEncoder().encode('A shopping list')),
};

function drawMap(): void {
  const canvas = $<HTMLCanvasElement>('map'), one = devicePixelRatio, mode = dark.matches ? 1 : 0; canvas.width = canvas.clientWidth * one; canvas.height = canvas.clientHeight * one;
  const g = canvas.getContext('2d')!, { cols, rows } = world.size, r = Math.min((canvas.width - 4 * one) / ((cols + 0.5) * WIDE), (canvas.height - 4 * one) / (rows * 1.5 + 0.5));
  const left = (canvas.width - (cols + 0.5) * WIDE * r) / 2, top = (canvas.height - (rows * 1.5 + 0.5) * r) / 2;
  const at = (id: number): [number, number] => [left + (cell(id).col + 0.5 + (cell(id).row & 1) / 2) * WIDE * r, top + (cell(id).row * 1.5 + 1) * r];
  const hex = (x: number, y: number, size: number): void => { g.beginPath(); for (let i = 0; i < 6; i++) { const turn = (i * 60 - 30) * (Math.PI / 180); g.lineTo(x + Math.cos(turn) * size, y + Math.sin(turn) * size); } g.closePath(); g.fill(); };
  for (const region of world.regions) {
    const [x, y] = at(region.id), fog = region.fog[0];
    if (fog === FOG.unknown) { g.fillStyle = mode ? '#2f3935' : '#d5dad6'; hex(x, y, r * 0.22); continue; }
    g.globalAlpha = fog === FOG.seen ? 0.55 : 1; g.fillStyle = GROUND[mainTerrain(region)][mode]!; hex(x, y, r * 0.97); g.globalAlpha = 1;
  }
  const dot = (id: number, size: number, colour: string): void => { const [x, y] = at(id); g.beginPath(); g.arc(x, y, size, 0, 7); g.fillStyle = colour; g.fill(); g.strokeStyle = mode ? '#121815' : '#fff'; g.lineWidth = 1.5 * one; g.stroke(); };
  for (const scout of world.movers) if (scout.civ === 0) dot(scout.region, Math.max(3.5 * one, r * 0.45), mode ? '#f0b95c' : '#8a5710');
  dot(world.starts[0]!, Math.max(6 * one, r * 0.75), mode ? '#ff9b8f' : '#b3261e');
}
function draw(): void {
  drawMap();
  const wood = near().flatMap((id) => depositsIn(world, id)).filter(({ resource }) => resource === 'wood');
  $('day').textContent = `Day ${day()}`; $('print').textContent = pretty(hashWorld(world));
  $('known').textContent = `${world.regions.filter(({ fog }) => fog[0] !== FOG.unknown).length.toLocaleString('en')} of ${world.regions.length.toLocaleString('en')}`;
  $('wood').textContent = `${Math.round(wood.reduce((sum, { left }) => sum + toNumber(left), 0)).toLocaleString('en')} of ${Math.round(wood.reduce((sum, { size }) => sum + toNumber(size), 0)).toLocaleString('en')}`;
  $('file').textContent = file ? `Day ${savedOn}, ${kb(file.length)}, version ${GAME_VERSION}` : 'None yet';
  const again = [...days].filter(([, { again: print }]) => print), rows = (again.length ? again : [...days]).filter(([when]) => when <= day()).slice(-6);
  $('list').innerHTML = rows.map(([when, { first, again: print }]) => `<tr><td>${when}</td><td><code>${pretty(first)}</code></td><td class="${print === first ? 'same' : ''}">${!print ? '' : print === first ? 'The same' : 'Different'}</td></tr>`).join('');
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-do]')) button.disabled = busy || (!file && !['save', 'play'].includes(button.dataset.do!));
}
let quick = false;
async function run(name: string): Promise<void> {
  if (busy) return; busy = true;
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-do]')) button.disabled = true;
  try { await DO[name]!(); } finally { busy = false; draw(); document.querySelector<HTMLElement>(`[data-do=${name}]`)!.focus({ preventScroll: true }); }
}
for (const button of document.querySelectorAll<HTMLElement>('[data-do]')) button.onclick = () => void run(button.dataset.do!);
const again = (): void => { if (!busy) { begin(); draw(); } }; $('new').onclick = again;
addEventListener('resize', draw); dark.onchange = draw;
/** For the report's own checks and its clip. */
Object.assign(globalThis, { alive: {
  quick: () => { quick = true; }, run, print: () => hashWorld(world), file: () => [...file!], size: () => file!.length,
  take: async (bytes: number[]) => { await load(new Uint8Array(bytes)); draw(); return hashWorld(world); },
} });
begin(); draw();
