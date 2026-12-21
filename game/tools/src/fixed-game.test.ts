import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { FixedGame } from './fixed-game.ts';
import { firstDifference, playFixedGame } from './fixed-game.ts';

const golden = JSON.parse(
  readFileSync(new URL('../determinism.golden.json', import.meta.url), 'utf8'),
) as FixedGame;

it('the fixed game matches the saved fingerprints', () => {
  expect(firstDifference(golden, playFixedGame())).toBeUndefined();
});

it('says on which day a game first differs', () => {
  const changed = { ...golden, days: golden.days.with(6, 'changed') };
  expect(firstDifference(golden, changed)).toContain('first on day 7');
});
