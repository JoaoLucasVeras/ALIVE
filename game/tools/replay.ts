/**
 * The replay checker. `npm run replay` plays the recorded games in `tools/replays` again and checks
 * that each comes to the same as when it was recorded. `npm run replay -- <file>` does it with any
 * recording. `npm run replay -- --update` records the games in `tools/replays` anew, on purpose.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { writeRecording } from '@alive/sim';
import { checkReplay } from './src/replays.ts';

const data = loadGameData(gameData);
const folder = fileURLToPath(new URL('./replays/', import.meta.url));
const update = process.argv.includes('--update');
const asked = process.argv.slice(2).filter((word) => word !== '--update');
if (update && asked.length > 0) {
  console.error('--update is only for the recorded games in tools/replays.');
  process.exit(1);
}
const files =
  asked.length > 0
    ? // npm runs this in `game`, wherever it was called.
      asked.map((path) => resolve(process.env.INIT_CWD ?? '.', path))
    : readdirSync(folder)
        .sort()
        .map((name) => resolve(folder, name));
if (files.length === 0) {
  console.error('There are no recorded games in tools/replays.');
  process.exitCode = 1;
}

for (const path of files) {
  console.log(basename(path));
  const { lines, problem, replay } = checkReplay(readFileSync(path), data, update);
  for (const line of lines) console.log(`  ${line}`);
  if (update && replay) {
    writeFileSync(path, writeRecording(replay, data));
    console.log(`  ${problem === undefined ? 'Saved again.' : `${problem} Saved as it is now.`}`);
  } else if (problem !== undefined) {
    console.error(`  ${problem}`);
    process.exitCode = 1;
  }
}
if (process.exitCode && !update && asked.length === 0) {
  console.error('If you meant to change the simulation, see "Replays" in README.md.');
}
