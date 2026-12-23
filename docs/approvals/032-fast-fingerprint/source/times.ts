// Times the old and the new fingerprint on every world size. As one file, for any computer:
//   game/node_modules/.bin/esbuild docs/approvals/032-fast-fingerprint/source/times.ts --bundle --platform=node --outfile=<file>.cjs
// Each world runs in its own process, one after the other.
import { execFileSync } from 'node:child_process';
import { cpus } from 'node:os';
import gameData from '../../../../game/packages/data/game_data.json' with { type: 'json' };
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import type { Kind } from './worlds.ts';
import { play, SIZES, start } from './worlds.ts';

const DAYS = 20;
const [, file = '', size, kind] = process.argv;
if (size) {
  const { old, now, sim, codes } = play(start(size, kind as Kind, loadGameData(gameData)), DAYS, () => performance.now());
  const average = (list: number[]): number => list.reduce((sum, time) => sum + time, 0) / list.length;
  // The first day runs before the computer has made the code fast.
  const later = now.slice(20), slow = [...later].sort((a, b) => a - b)[Math.floor(later.length * 0.99)]!;
  const row = { old: average(old), oldWorst: Math.max(...old), now: average(later), slow, worst: Math.max(...later), firstDay: Math.max(...now.slice(0, 20)), day: average(later) * 20, sim: average(sim.slice(20)), simWorst: Math.max(...sim.slice(20)) };
  console.log(size.padEnd(7), kind!.padEnd(5), Object.entries(row).map(([name, time]) => `${name} ${time.toFixed(2)}`).join('  '), codes.at(-1));
} else {
  console.log(cpus()[0]?.model, process.platform, process.version);
  for (const one of Object.keys(SIZES)) for (const each of ['new', 'late']) process.stdout.write(execFileSync(process.execPath, [file, one, each]));
}
