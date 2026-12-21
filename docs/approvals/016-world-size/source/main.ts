import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json' with { type: 'json' };
import type { Measured } from '../../../../game/tools/src/speed/measure.ts';
import { compile } from '../../../../game/tools/src/speed/catalogue.ts';
import { standIns } from '../../../../game/tools/src/speed/rules/index.ts';
import { makeTestGame } from '../../../../game/tools/src/speed/test-world.ts';
import type { TestGame } from '../../../../game/tools/src/speed/test-world.ts';
import { step } from '../../../../game/packages/sim/src/index.ts';
import { THEMES } from '../../../../game/apps/client/src/theme.ts';
import { AVERAGE_LIMIT, FAST_STEP, SIZES, WORST_LIMIT } from './sizes.ts';

type Result = Measured & { land: number; civs: number };
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const data = loadGameData(gameData);
const catalogue = compile(data);
const canvas = $<HTMLCanvasElement>('map');
const worlds = new Map<number, TestGame>();
const results = new Map<number, Result>();
let picked = 2;
let heavier = 1;
let running = false;

const PEOPLES = ['#1d9e75', '#d85a30', '#7f77dd', '#3f74c4', '#b8477d', '#9a7416', '#5f6673'];
const DESERT = { light: ['#ecdcaa', '#e3eae0'], dark: ['#857650', '#87928b'] };

function worldOf(index: number): TestGame {
  const ready = worlds.get(index);
  if (ready) return ready;
  const size = SIZES[index]!;
  const game = makeTestGame(size.land, size.civs, data, catalogue);
  // Two days, so every region has found its owner.
  const systems = standIns(game, catalogue);
  for (let i = 0; i < 40; i++) step(game.world, [], systems);
  worlds.set(index, game);
  return game;
}

/** Every world is drawn at the same scale, so a small one looks small. */
function draw(): void {
  const { ground, world } = worldOf(picked);
  const widest = worldOf(2).ground.size;
  const frame = { cols: Math.max(widest.cols, ground.size.cols), rows: Math.max(widest.rows, ground.size.rows) };
  const wide = canvas.clientWidth;
  const hex = wide / (frame.cols + 0.5);
  const high = Math.ceil(hex * 0.866 * (frame.rows + 0.4));
  const ratio = Math.min(3, devicePixelRatio || 1);
  canvas.width = wide * ratio;
  canvas.height = high * ratio;
  canvas.style.height = `${high}px`;
  const c = canvas.getContext('2d')!;
  c.scale(ratio, ratio);
  const chosen = document.documentElement.dataset['theme'];
  const name = chosen === 'dark' || (chosen !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  const theme = THEMES[name];
  const land: Record<string, string> = {
    water: theme.water, plains: theme.plains, forest: theme.forest, hills: theme.hills,
    mountain: theme.mountain, wetland: theme.wetland, desert: DESERT[name][0]!, tundra: DESERT[name][1]!,
  };
  c.fillStyle = theme.water;
  c.fillRect(0, 0, wide, high);
  const left = ((frame.cols - ground.size.cols) / 2) * hex;
  const top = ((frame.rows - ground.size.rows) / 2) * hex * 0.866;
  const at = (id: number): [number, number] => {
    const cell = ground.cells[id]!;
    return [left + (cell.col + 0.5 + (cell.row & 1) / 2) * hex, top + (cell.row + 0.6) * hex * 0.866];
  };
  const tile = (id: number): void => {
    const [x, y] = at(id);
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const turn = (Math.PI / 180) * (60 * i - 30);
      c.lineTo(x + hex * 0.6 * Math.cos(turn), y + hex * 0.6 * Math.sin(turn));
    }
    c.fill();
  };
  for (const region of world.regions) {
    if (region.terrain === 'water') continue;
    c.fillStyle = land[region.terrain]!;
    tile(region.id);
    if (region.owner < 0) continue;
    c.globalAlpha = 0.5;
    c.fillStyle = PEOPLES[region.owner % PEOPLES.length]!;
    tile(region.id);
    c.globalAlpha = 1;
  }
  for (const place of world.settlements) {
    if (place.civ < 0) continue;
    const [x, y] = at(place.region);
    c.beginPath();
    c.arc(x, y, Math.max(1, hex * (0.22 + place.tier * 0.17)), 0, 7);
    c.fillStyle = '#fff';
    c.fill();
    c.strokeStyle = '#1d2622';
    c.lineWidth = Math.max(0.5, hex * 0.1);
    c.stroke();
  }
}

const ms = (value: number): string => `${value < 10 ? value.toFixed(1) : Math.round(value)} ms`;

function show(): void {
  const size = SIZES[picked]!;
  const { world } = worldOf(picked);
  document.querySelectorAll<HTMLButtonElement>('#sizes button').forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === picked));
  });
  document.querySelectorAll<HTMLButtonElement>('#rules button').forEach((button) => {
    button.setAttribute('aria-pressed', String(Number(button.dataset['times']) === heavier));
  });
  const places = world.settlements.filter((place) => place.civ >= 0).length;
  $('facts').textContent = `${size.land.toLocaleString('en')} land regions, you and ${size.civs - 1} rivals, ${places} settlements when the land is full.${size.land > 3250 ? ' Drawn at a smaller scale than the others, to fit.' : ''}`;
  $<HTMLButtonElement>('run').disabled = running;
  const result = results.get(picked);
  if (!result) {
    $('result').innerHTML = `<p class="soft">${running ? 'Measuring. It takes between 2 and 60 seconds.' : 'Not measured on this device yet.'}</p>`;
    return;
  }
  const rows: [string, number, number][] = [
    ['Average step', result.averageTick * heavier, AVERAGE_LIMIT],
    ['Slowest 1 in 100', result.slowTick * heavier, WORST_LIMIT],
  ];
  const good = rows.every(([, value, limit]) => value <= limit);
  const keepsUp = rows.every(([, value]) => value <= FAST_STEP);
  $('result').innerHTML =
    rows
      .map(([label, value, limit]) => {
        const share = Math.min(100, (value / limit) * 50);
        return `<div class="row"><span>${label}</span><i><u class="${value > limit ? 'over' : ''}" style="width:${share}%"></u></i><b>${ms(value)}</b><small>our limit ${limit} ms</small></div>`;
      })
      .join('') +
    `<p class="${good ? 'ok' : keepsUp ? 'near' : 'bad'}">${
      good
        ? 'Within both limits on this device.'
        : keepsUp
          ? `Over our own limit, but the game still keeps up: at fast speed a step may take ${FAST_STEP} ms.`
          : 'Too slow on this device: the game would fall behind.'
    }</p>`;
}

async function run(): Promise<void> {
  running = true;
  const index = picked;
  show();
  const code = $('worker').textContent ?? '';
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  const worker = new Worker(url);
  try {
    const { land, civs } = SIZES[index]!;
    results.set(
      index,
      await new Promise<Result>((done, fail) => {
        worker.onmessage = (event: MessageEvent<Result>) => done(event.data);
        worker.onerror = (event) => fail(new Error(event.message));
        worker.postMessage({ land, civs });
      }),
    );
    running = false;
    show();
  } catch {
    running = false;
    show();
    $('result').innerHTML = '<p class="bad">The test could not run in this browser.</p>';
  } finally {
    worker.terminate();
    URL.revokeObjectURL(url);
  }
}

$('sizes').innerHTML = SIZES.map((size) => `<button><b>${size.name}</b><small>${size.land.toLocaleString('en')} regions<br>${size.civs - 1} rivals</small></button>`).join('');
document.querySelectorAll('#sizes button').forEach((button, i) =>
  button.addEventListener('click', () => {
    picked = i;
    show();
    draw();
  }),
);
document.querySelectorAll<HTMLElement>('#rules button').forEach((button) =>
  button.addEventListener('click', () => {
    heavier = Number(button.dataset['times']);
    show();
  }),
);
$('run').addEventListener('click', () => void run());
addEventListener('resize', draw);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw);
new MutationObserver(draw).observe(document.documentElement, { attributeFilter: ['data-theme'] });
show();
draw();
/** For measuring every size at once from outside the page. */
Object.assign(window, { speedResults: results });
