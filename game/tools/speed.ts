/**
 * How large a world can the simulation run? See src/speed/README.md.
 * `npm run speed` measures every size; `npm run speed -- 1800x9` measures one.
 * Each world runs in its own process, so one never slows down the next.
 */
import { execFileSync } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { compile } from './src/speed/catalogue.ts';
import { measure } from './src/speed/measure.ts';
import { makeTestGame } from './src/speed/test-world.ts';

const LANDS = [80, 200, 450, 800, 1200, 1800, 2400, 3250, 5000, 8000];
const CIVS = [2, 4, 8, 12, 16, 24];

const args = process.argv.slice(2);
const sizes = args.filter((arg) => /^\d+x\d+$/.test(arg));
const memory = (): number => {
  (globalThis as { gc?: () => void }).gc?.();
  return process.memoryUsage().heapUsed / 1e6;
};

if (args.includes('--one')) {
  const [land = 0, civs = 0] = (sizes[0] ?? '').split('x').map(Number);
  const data = loadGameData(gameData);
  const catalogue = compile(data);
  const before = memory();
  const game = makeTestGame(land, civs, data, catalogue);
  const result = measure(game, catalogue, () => performance.now());
  const megabytes = memory() - before;
  console.log(JSON.stringify({ land, civs, ...result, megabytes, tick: game.world.tick }));
} else {
  const all = sizes.length > 0 ? sizes : LANDS.flatMap((l) => CIVS.map((c) => `${l}x${c}`));
  console.log(JSON.stringify({ computer: cpus()[0]?.model, node: process.version }));
  for (const size of all) {
    process.stdout.write(
      execFileSync(process.execPath, [
        ...['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--expose-gc'],
        ...[fileURLToPath(import.meta.url), '--one', size],
      ]),
    );
  }
}
