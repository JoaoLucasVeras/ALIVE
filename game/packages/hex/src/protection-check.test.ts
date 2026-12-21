import { expect, test } from 'vitest';

// Fails on purpose, to show that GitHub blocks a failing change. Never merged.
test('main is protected from failing changes', () => {
  expect('failing').toBe('passing');
});
