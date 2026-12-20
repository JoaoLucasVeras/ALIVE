/**
 * The same-result test: plays a fixed game and compares its fingerprints with the saved ones.
 * Run it with `npm run determinism`. Add `-- --update` to save new fingerprints on purpose.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { firstDifference, playFixedGame } from './src/fixed-game.ts';
import type { FixedGame } from './src/fixed-game.ts';

const goldenFile = fileURLToPath(new URL('./determinism.golden.json', import.meta.url));
const result = playFixedGame();
console.log(`Seed ${result.seed}, ${result.ticks} ticks. Fingerprint: ${result.final}`);

if (process.argv.includes('--update')) {
  writeFileSync(goldenFile, `${JSON.stringify(result, null, 2)}\n`);
  console.log('Saved as the new expected result.');
} else {
  const difference = firstDifference(
    JSON.parse(readFileSync(goldenFile, 'utf8')) as FixedGame,
    result,
  );
  if (difference) {
    console.error(`DIFFERENT from the expected result: ${difference}`);
    console.error(
      'If you meant to change the simulation, see "The same-result test" in README.md.',
    );
    process.exitCode = 1;
  } else {
    console.log(`Matches the expected result on every one of ${result.days.length} days.`);
  }
}
