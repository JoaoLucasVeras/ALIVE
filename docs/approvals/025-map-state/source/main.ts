// The page of report 025. It runs the game's own code: createWorld, checkMap and hashWorld.
import { cellToId, idToCell, isInside, move, neighboursInside } from '../../../../game/packages/hex/src/index.ts';
import { schemaVersion } from '../../../../game/packages/data/game_data.json';
import type { GameMap, Terrain } from '../../../../game/packages/mapgen/src/index.ts';
import { mainTerrain, MapError, testMap } from '../../../../game/packages/mapgen/src/index.ts';
import type { World } from '../../../../game/packages/sim/src/index.ts';
import { claimStrength, createWorld, FOG, fx, hashWorld, setClaim } from '../../../../game/packages/sim/src/index.ts';

const $ = <T extends Element = HTMLElement>(id: string): T => document.getElementById(id) as unknown as T;
const data = { schemaVersion };
const PEOPLES = ['#1d9e75', '#d85a30', '#7f77dd', '#3f74c4', '#b8477d', '#9a7416', '#5f6673'];
const TERRAIN: Record<Terrain, string> = {
  plains: 'Plains', forest: 'Forest', hills: 'Hills', mountain: 'Mountains', desert: 'Desert',
  wetland: 'Wetland', tundra: 'Tundra', lake: 'Lake', sea: 'Sea',
};
const SITE = { fertileDelta: 'Fertile delta', mountainPass: 'Mountain pass', sacredGrove: 'Sacred grove' };
const RAIN = { dry: 'dry', medium: 'some rain', wet: 'much rain' };
const EDGE = ['east', 'south-east', 'south-west', 'west', 'north-west', 'north-east'];
const R = 30;
const WIDE = Math.sqrt(3) * R;

let world: World;
let picked = 57;
let before = '';

const settings = () => ({ seed: Number($<HTMLInputElement>('seed').value), civilisations: Number($<HTMLSelectElement>('civs').value) });
const eyes = (): number => Number($<HTMLSelectElement>('eyes').value);

function make(): void {
  const box = $<HTMLInputElement>('seed');
  if (!/^\d{1,9}$/.test(box.value)) box.value = '2027';
  world = createWorld(settings(), data);
  const old = $<HTMLSelectElement>('eyes').value;
  $('eyes').innerHTML = '<option value="-1">Everyone (no fog)</option>' + world.civilisations.map(({ id }) => `<option value="${id}">People ${id + 1}</option>`).join('');
  $<HTMLSelectElement>('eyes').value = Number(old) < world.civilisations.length && old !== '' ? old : '-1';
  show();
}

const centre = (id: number): [number, number] => {
  const { col, row } = idToCell(world.size, id);
  return [(col + 0.5 + (row & 1) / 2) * WIDE, R * (1 + row * 1.5)];
};
const corner = (id: number, turn: number, r = R): string => {
  const [x, y] = centre(id);
  const angle = (Math.PI / 180) * (60 * turn - 30);
  return `${(x + r * Math.cos(angle)).toFixed(1)},${(y + r * Math.sin(angle)).toFixed(1)}`;
};
const outline = (id: number, r = R): string => [0, 1, 2, 3, 4, 5].map((i) => corner(id, i, r)).join(' ');

function draw(): void {
  const who = eyes();
  const map = $<SVGSVGElement>('map');
  map.setAttribute('viewBox', `0 0 ${((world.size.cols + 0.5) * WIDE).toFixed(0)} ${R * (world.size.rows * 1.5 + 0.5)}`);
  let land = '', lines = '', marks = '';
  for (const region of world.regions) {
    const { id } = region;
    const fog = who < 0 ? FOG.visible : (region.fog[who] ?? FOG.unknown);
    const hidden = fog === FOG.unknown;
    const [x, y] = centre(id);
    land += `<polygon class="hex" data-id="${id}" points="${outline(id)}" fill="var(--${hidden ? 'fog' : mainTerrain(region)})" stroke="var(--bg)" stroke-opacity=".35"/>`;
    if (hidden) continue;
    // Each smaller patch is drawn as a disc as large as its share of the region.
    region.mix.slice(1).forEach(({ terrain, share }, i) => {
      const r = Math.sqrt((share / 1000) * 2.598 * R * R / Math.PI);
      land += `<circle cx="${x + (i ? 13 : -11)}" cy="${y + (i ? -9 : 9)}" r="${r.toFixed(1)}" fill="var(--${terrain})" stroke="var(--ink)" stroke-opacity=".18" pointer-events="none"/>`;
    });
    for (const edge of region.rivers) lines += `<polyline points="${corner(id, edge)} ${corner(id, edge + 1)}" stroke="var(--river)" stroke-width="6" stroke-linecap="round"/>`;
    if (region.owner !== null && fog === FOG.visible) marks += `<polygon points="${outline(id, R - 4)}" fill="${PEOPLES[region.owner]}" fill-opacity=".3" stroke="${PEOPLES[region.owner]}" stroke-width="4"/>`;
    if (region.claims.length > 0 && fog === FOG.visible) region.claims.forEach(({ civ }, i) => (marks += `<circle cx="${x - 12 + i * 9}" cy="${y + 17}" r="4" fill="${PEOPLES[civ]}" stroke="#fff"/>`));
    if (region.site) marks += `<text x="${x}" y="${y + 8}" text-anchor="middle" font-size="25" fill="var(--ink)" stroke="var(--bg)" stroke-width="4" paint-order="stroke">★</text>`;
    if (fog === FOG.seen) marks += `<polygon points="${outline(id)}" fill="var(--fog)" fill-opacity=".55"/>`;
  }
  marks += `<polygon points="${outline(picked, R - 1)}" fill="none" stroke="var(--ink)" stroke-width="4"/>`;
  map.style.background = who < 0 ? 'var(--sea)' : 'var(--fog)';
  map.innerHTML = `${land}<g fill="none" pointer-events="none">${lines}</g><g pointer-events="none">${marks}</g>`;
}

const percent = (share: number): string => `${share / 10}%`;
const name = (civ: number): string => `People ${civ + 1}`;

function card(): void {
  const region = world.regions[picked]!;
  const who = eyes();
  const known = who < 0 ? FOG.visible : region.fog[who]!;
  const rows: [string, string][] = [];
  if (known !== FOG.unknown) {
    rows.push(['Ground', region.mix.map(({ terrain, share }) => `${TERRAIN[terrain]} ${percent(share)}`).join(', ')]);
    rows.push(['Climate', `${region.temperature[0]!.toUpperCase()}${region.temperature.slice(1)}, ${RAIN[region.rainfall]}`]);
    rows.push(['River', region.rivers.length > 0 ? `Along its ${region.rivers.map((edge) => EDGE[edge]).join(', ')} side` : 'None']);
    rows.push(['Coast', region.coast ? 'Yes' : 'No']);
    rows.push(['Special site', region.site ? SITE[region.site] : 'None']);
  }
  if (known === FOG.visible) {
    rows.push(['Held by', region.owner === null ? 'Nobody' : name(region.owner)]);
    rows.push(['Claims', region.claims.map(({ civ, strength }) => `${name(civ)}: ${strength / 1000}`).join(', ') || 'None']);
  }
  const words = ['unknown', 'seen before', 'in sight'];
  rows.push(['Known to', who < 0 ? region.fog.map((fog, civ) => `${name(civ)}: ${words[fog]}`).join(', ') : `${name(who)}: ${words[known]}`]);
  $('card').innerHTML = `<h1>${known === FOG.unknown ? 'Unknown land' : TERRAIN[mainTerrain(region)]}</h1><dl>` + `<div><dt>Region</dt><dd>${region.id}, column ${region.col}, row ${region.row}</dd></div>` + rows.map(([term, text]) => `<div><dt>${term}</dt><dd>${text}</dd></div>`).join('') + '</dl>';
}

function show(): void {
  const print = hashWorld(world);
  $('hash').textContent = print;
  $('same').textContent = before === '' ? '' : before === print ? 'The same as before' : 'Different from before';
  before = print;
  draw();
  card();
}

function pick(id: number): void {
  picked = id;
  draw();
  card();
}

const ACTS: [string, () => void][] = [
  ['People 1 holds it', () => { const at = world.regions[picked]!; at.owner = 0; if (!at.claims.length) setClaim(at, 0, fx(1)); }],
  ['People 2 claims it', () => { if (world.civilisations.length > 1) { const at = world.regions[picked]!; setClaim(at, 1, fx((claimStrength(at, 1) + 500) / 1000)); } }],
  ['People 1 sees it', () => {
    for (const region of world.regions) if (region.fog[0] === FOG.visible) region.fog[0] = FOG.seen;
    const here = world.regions[picked]!;
    for (const cell of [here, ...neighboursInside(world.size, here)]) world.regions[cellToId(world.size, cell)]!.fog[0] = FOG.visible;
  }],
];
for (const [label, act] of ACTS) {
  const button = document.createElement('button');
  button.textContent = label;
  button.onclick = () => { act(); show(); };
  $('acts').append(button);
}

const BREAKS: [string, (map: GameMap) => void][] = [
  ['Nothing wrong', () => undefined],
  ['Lose a region', (map) => map.regions.pop()],
  ['River on one bank', (map) => map.regions[89]!.rivers.push(0)],
  ['Ground of 90%', (map) => (map.regions[45]!.mix = [{ terrain: 'plains', share: fx(0.9) }])],
  ['Site in the sea', (map) => (map.regions[0]!.site = 'sacredGrove')],
];
function load(what: string, change: (map: GameMap) => void): void {
  const map = testMap();
  change(map);
  try {
    createWorld(settings(), data, map);
    $('result').className = '';
    $('result').textContent = 'Accepted. Every region agrees with the ones around it.';
  } catch (error) {
    if (!(error instanceof MapError)) throw error;
    $('result').className = 'no';
    $('result').textContent = `Refused: ${error.problems.join('; ')}.`;
  }
  $('result').dataset['what'] = what;
}
for (const [label, change] of BREAKS) {
  const button = document.createElement('button');
  button.textContent = label;
  button.onclick = () => load(label, change);
  $('breaks').append(button);
}

$('civs').innerHTML = [1, 2, 3, 4, 5, 6, 7].map((n) => `<option${n === 3 ? ' selected' : ''}>${n}</option>`).join('');
$('key').innerHTML = Object.entries(TERRAIN).map(([id, text]) => `<span><i style="background:var(--${id})"></i>${text}</span>`).join('') + '<span><i style="background:var(--river)"></i>River</span><span>★ Special site</span><span>Discs: smaller patches</span>';
$('make').onclick = make;
$('eyes').onchange = () => { draw(); card(); };
$('map').addEventListener('click', (event) => { const id = (event.target as Element).getAttribute('data-id'); if (id !== null) pick(Number(id)); });
$('map').addEventListener('keydown', (event) => {
  const odd = idToCell(world.size, picked).row % 2 === 1;
  const edge = { ArrowRight: 0, ArrowLeft: 3, ArrowDown: odd ? 2 : 1, ArrowUp: odd ? 4 : 5 }[(event as KeyboardEvent).key];
  if (edge === undefined) return;
  event.preventDefault();
  const cell = move(idToCell(world.size, picked), edge);
  if (isInside(world.size, cell)) pick(cellToId(world.size, cell));
});
make();
load('Nothing wrong', () => undefined);
