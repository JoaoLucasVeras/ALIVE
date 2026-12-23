/**
 * The map test: makes 100 maps of every size and kind of land, checks each one, times it, and
 * compares the results with the saved ones. Run it with `npm run maps`. Add `-- --update` to save
 * new results on purpose. Each kind of land runs in its own process, so it takes one to two minutes.
 */
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fnv1a64 } from '@alive/data/hash';
import { LAND_SHAPES } from '@alive/mapgen';
import { MAP_KINDS, mapOf, mapPrint, mapProblems } from './src/maps.ts';

const SEEDS = 100;
/** The plan's limit for making one map, in milliseconds. A slow computer only gets a warning. */
const LIMIT = 300;

interface Result {
  kind: string;
  print: string;
  middle: number;
  slowest: number;
  problems: string[];
}

const goldenFile = fileURLToPath(new URL('./maps.golden.json', import.meta.url));
const only = process.argv.indexOf('--only');
if (only > 0) {
  const kinds = MAP_KINDS.filter(({ shape }) => shape === process.argv[only + 1]);
  console.log(JSON.stringify(kinds.map(tryKind)));
} else {
  const parts = await Promise.all(LAND_SHAPES.map(inOwnProcess));
  report(parts.flat());
}

function tryKind(settings: (typeof MAP_KINDS)[number]): Result {
  const prints: string[] = [];
  const times: number[] = [];
  const problems: string[] = [];
  for (let seed = 1; seed <= SEEDS; seed++) {
    const start = performance.now();
    const map = mapOf(settings, seed);
    times.push(performance.now() - start);
    prints.push(mapPrint(map));
    problems.push(...mapProblems(map, settings).map((problem) => `seed ${seed}: ${problem}`));
  }
  if (new Set(prints).size < SEEDS) problems.push('two seeds gave the same map');
  times.sort((a, b) => a - b);
  return {
    kind: `${settings.size} ${settings.shape}`,
    print: fnv1a64(prints.join()),
    middle: times[SEEDS / 2] ?? 0,
    slowest: times.at(-1) ?? 0,
    problems,
  };
}

function inOwnProcess(shape: string): Promise<Result[]> {
  const flags = ['--experimental-strip-types', '--disable-warning=ExperimentalWarning'];
  const args = [...flags, fileURLToPath(import.meta.url), '--only', shape];
  return new Promise((resolve, reject) => {
    execFile(process.execPath, args, (error, output) => {
      if (error) reject(error);
      else resolve(JSON.parse(output) as Result[]);
    });
  });
}

function report(results: readonly Result[]): void {
  const update = process.argv.includes('--update');
  const saved = update
    ? {}
    : (JSON.parse(readFileSync(goldenFile, 'utf8')) as Record<string, string>);
  for (const { kind, print, middle, slowest, problems } of results) {
    const all = [...problems];
    if (!update && saved[kind] !== print) all.push('DIFFERENT maps from the saved ones');
    const late = slowest > LIMIT ? `  SLOW: over ${LIMIT} ms` : '';
    console.log(`${kind.padEnd(18)} ${print} ${ms(middle)} middle ${ms(slowest)} slowest${late}`);
    for (const problem of all) console.error(`  ${problem}`);
    if (all.length > 0) process.exitCode = 1;
  }
  if (process.exitCode) return;
  const prints = Object.fromEntries(results.map(({ kind, print }) => [kind, print]));
  if (update) writeFileSync(goldenFile, `${JSON.stringify(prints, null, 2)}\n`);
  console.log(update ? 'Saved.' : `All ${results.length * SEEDS} maps are good and as expected.`);
}

function ms(time: number): string {
  return `${time.toFixed(0).padStart(4)} ms`;
}
