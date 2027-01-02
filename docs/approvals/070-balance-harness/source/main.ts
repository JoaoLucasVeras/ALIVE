import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json';
import { chartsOf } from '../../../../game/tools/src/harness/charts.ts';
import { CHART_CSS, CHART_SCRIPT } from '../../../../game/tools/src/harness/page.ts';
import type { GameRecord } from '../../../../game/tools/src/harness/play-game.ts';
import { summarise } from '../../../../game/tools/src/harness/summary.ts';
import { count } from '../../../../game/tools/src/harness/words.ts';

declare const THREAD: string;
declare const GAMES: string;
const data = loadGameData(gameData);
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const style = document.createElement('style');
style.textContent = CHART_CSS;
document.head.prepend(style);

const packed = Uint8Array.from(atob(GAMES), (sign) => sign.charCodeAt(0));
const start = async (): Promise<void> => {
const runs = (await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).json()) as GameRecord[][];
let food = 1;
const draw = (): void => {
  $('charts').innerHTML = chartsOf(summarise(runs[food] ?? [], data), data);
  document.querySelectorAll<HTMLElement>('[data-food]').forEach((each) => each.setAttribute('aria-pressed', String(Number(each.dataset.food) === food)));
};
const range = (values: readonly number[]): string => {
  const [low = 0, high = 0] = [Math.min(...values), Math.max(...values)];
  return low === high ? count(low) : `${count(low)} to ${count(high)}`;
};
const told = ({ seed, peoples, fault }: GameRecord, seconds: number): string => {
  if (fault) return `World ${seed} stopped with a fault: ${fault}`;
  const hungry = peoples.filter(({ years }) => years.some(({ held }) => held.hungry > 0)).length;
  return `World ${seed} is in the charts, played in ${seconds.toFixed(0)} seconds. Villages on day ${range(peoples.flatMap(({ milestones }) => milestones.village ?? []))}, and ${range(peoples.map(({ years }) => years.at(-1)?.people ?? 0))} people after 20 years. ${hungry === 0 ? 'Nobody went hungry.' : `Hungry peoples: ${hungry} of 5.`}`;
};

document.querySelectorAll<HTMLElement>('[data-food]').forEach((each) => each.addEventListener('click', () => { food = Number(each.dataset.food); draw(); }));
const next = (): void => { $<HTMLInputElement>('seed').value = String(Math.max(...(runs[food] ?? []).map(({ seed }) => seed)) + 1); };
$('more').addEventListener('submit', (event) => {
  event.preventDefault();
  const seed = Number($<HTMLInputElement>('seed').value), run = runs[food];
  if (!Number.isSafeInteger(seed) || seed < 1 || seed > 999_999_999) return void ($('says').textContent = 'A world number is a whole number from 1 to 999,999,999.');
  if (run?.some((game) => game.seed === seed)) return void ($('says').textContent = `World ${seed} is in the charts already. Try another number.`);
  const from = performance.now(), thread = new Worker(URL.createObjectURL(new Blob([THREAD], { type: 'text/javascript' })));
  const busy = (is: boolean): void => document.querySelectorAll<HTMLButtonElement>('.bar button').forEach((each) => void (each.disabled = is));
  busy(true);
  thread.onerror = () => { busy(false); $('says').textContent = 'This game could not be played here.'; };
  thread.onmessage = ({ data: { year, game } }: MessageEvent<{ year?: number; game?: GameRecord }>) => {
    if (year !== undefined) $('says').textContent = `Playing world ${seed}: year ${year} of 20`;
    if (!game) return;
    thread.terminate(); run?.push(game); busy(false); draw(); next();
    $('says').textContent = told(game, (performance.now() - from) / 1000);
  };
  thread.postMessage({ seed, food, days: 1200 });
});
draw(); next(); new Function(CHART_SCRIPT)();
Object.assign(globalThis, { alive: { runs } });
document.body.dataset.ready = '';
};
void start();
