import { readFileSync } from 'node:fs';
import { deserialize, serialize } from '@alive/sim';
import { expect, it } from 'vitest';
import type { FixedGame } from './fixed-game.ts';
import { firstDifference, playFixedGame } from './fixed-game.ts';

const golden = JSON.parse(
  readFileSync(new URL('../determinism.golden.json', import.meta.url), 'utf8'),
) as FixedGame;

it('the fixed game matches the saved fingerprints', () => {
  expect(firstDifference(golden, playFixedGame())).toBeUndefined();
});

it('the fixed game stays the same when it is saved and loaded every night', () => {
  const nights = playFixedGame(undefined, undefined, (world) => deserialize(serialize(world)));
  expect(firstDifference(golden, nights)).toBeUndefined();
});

it('says on which day a game first differs', () => {
  const changed = { ...golden, days: golden.days.with(6, 'changed') };
  expect(firstDifference(golden, changed)).toContain('first on day 7');
});
