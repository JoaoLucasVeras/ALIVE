import { expect, it } from 'vitest';
import { ordinal } from './advisor-words.ts';

it('counts houses as people do, also past twenty', () => {
  const some = [1, 10, 11, 12, 13, 20, 21, 22, 23, 24, 101, 111, 112].map(ordinal);
  expect(some.slice(0, 6)).toEqual(['first', 'tenth', '11th', '12th', '13th', '20th']);
  expect(some.slice(6)).toEqual(['21st', '22nd', '23rd', '24th', '101st', '111th', '112th']);
});
