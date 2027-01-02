/**
 * The balance harness: plays many games without a screen, as fast as it can, and reports how the peoples
 * got on. `npm run harness` plays 50 games. See "Many games at once" in README.md for what can be changed.
 */
import { execFile } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { askedFor, USAGE } from './src/harness/asked.ts';
import { tablesOf } from './src/harness/csv.ts';
import { pageOf } from './src/harness/page.ts';
import type { GameRecord } from './src/harness/play-game.ts';
import { playGame } from './src/harness/play-game.ts';
import { summarise } from './src/harness/summary.ts';
import { summaryText } from './src/harness/words.ts';

const data = loadGameData(gameData);
const args = process.argv.slice(2);
const asked = askedFor(args);
if (typeof asked === 'string') {
  console.error(`${asked}\n\n${USAGE}`);
  process.exit(1);
}
const { run, seeds, name, only } = asked;
const days = run.years * data.defaults.time.daysPerYear;

if (only !== undefined) {
  // One game in a process of its own, for the harness that started it.
  process.stdout.write(JSON.stringify(playGame({ ...run.settings, seed: only }, days, data)));
} else {
  const start = performance.now();
  const games = await playAll();
  const seconds = (performance.now() - start) / 1000;
  const summary = summarise(games, data);
  const title = `${run.years} years, ${run.settings.size} ${run.settings.shape}, ${run.settings.civilisations} peoples. ${run.choices}`;
  const text = summaryText(summary, title, data);
  const folder = fileURLToPath(new URL(`./results/${name}/`, import.meta.url));
  mkdirSync(folder, { recursive: true });
  const files = {
    ...tablesOf(games, data),
    'summary.txt': text,
    'charts.html': pageOf(summary, title, data),
    'games.json': JSON.stringify(games.sort((a, b) => a.seed - b.seed)),
  };
  for (const [file, content] of Object.entries(files))
    writeFileSync(resolve(folder, file), content);
  console.log(
    `${text}\nPlayed in ${seconds.toFixed(0)} seconds. Open ${resolve(folder, 'charts.html')}`,
  );
  if (summary.faults.length > 0) process.exitCode = 1;
}

/** As many games at a time as the computer has room for. */
async function playAll(): Promise<GameRecord[]> {
  const games: GameRecord[] = [];
  const waiting = [...seeds];
  const worker = async (): Promise<void> => {
    for (let seed = waiting.shift(); seed !== undefined; seed = waiting.shift()) {
      games.push(await inOwnProcess(seed));
      if (games.length % 10 === 0) console.error(`${games.length} of ${seeds.length} games`);
    }
  };
  await Promise.all(Array.from({ length: availableParallelism() }, worker));
  return games;
}

function inOwnProcess(seed: number): Promise<GameRecord> {
  const flags = ['--experimental-strip-types', '--disable-warning=ExperimentalWarning'];
  const all = [...flags, fileURLToPath(import.meta.url), ...args, '--only', String(seed)];
  return new Promise((done, fail) => {
    execFile(process.execPath, all, { maxBuffer: 1e9 }, (error, output) => {
      if (error) fail(error);
      else done(JSON.parse(output) as GameRecord);
    });
  });
}
