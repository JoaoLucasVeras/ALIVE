import { describe, expect, it } from 'vitest';
import { understandOrder } from './understand-order.ts';

describe('reading a typed order', () => {
  it.each([
    ['Gather berries before winter', 'gatherFood'],
    ['build us some HOUSES', 'buildHuts'],
    ['go and see who made that smoke', 'scoutEast'],
    ['find food in the woods', 'gatherFood'],
    ['attack the strangers', 'war'],
    ['   ', 'nothing'],
    ['sing a song', 'unclear'],
    ['tell us about theatre', 'unclear'],
  ])('%s: %s', (typed, meaning) => {
    expect(understandOrder(typed)).toBe(meaning);
  });
});
