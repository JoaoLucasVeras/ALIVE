import { describe, expect, it } from 'vitest';
import type { NewSave, SaveInfo } from './save-list.ts';
import { AUTOMATIC_KEPT, replacedBy } from './save-list.ts';

const MINUTE = 60_000;
const at = (minutes: number, more: Partial<NewSave> = {}): NewSave => ({
  ...{ game: 'a', course: 'a1', people: 'Ashvale', count: 10, size: 1, version: '0.3.0' },
  ...{ date: { year: 1, season: 'Spring', day: 1 }, tick: minutes * 600, at: minutes * MINUTE },
  ...more,
});
/** Saves one after the other, and gives the times of those that are left, newest first. */
function saveAll(...saves: NewSave[]): string[] {
  let list: SaveInfo[] = [];
  saves.forEach((save, id) => {
    const old = replacedBy(save, list);
    list = [{ ...save, id }, ...list.filter((one) => !old.includes(one.id))];
  });
  return list.map(({ at, name, game }) => `${game}${at / MINUTE}${name ?? ''}`);
}

describe('which saves stay', () => {
  it('the last three automatic ones of each game', () => {
    expect(AUTOMATIC_KEPT).toBe(3);
    const other = at(7, { game: 'b', course: 'b1' });
    expect(saveAll(at(5), other, at(10), at(15), at(20), at(25))).toEqual([
      ...['a25', 'a20', 'a15'],
      'b7',
    ]);
  });

  it('all with a name, and they take no place from the automatic ones', () => {
    const named = [1, 2, 3, 4, 5].map((minute) => at(minute, { name: 'x' }));
    expect(saveAll(at(0), ...named, at(6), at(11), at(16))).toEqual([
      ...['a16', 'a11', 'a6'],
      ...['a5x', 'a4x', 'a3x', 'a2x', 'a1x'],
    ]);
  });

  it('the older ones, when somebody leaves many times', () => {
    const leaves = [11, 12, 13, 14].map((minute) => at(minute, { leaving: true }));
    expect(saveAll(at(5), at(10), ...leaves)).toEqual(['a14', 'a5']);
    expect(saveAll(at(5), at(10), at(15, { leaving: true }))).toEqual(['a15', 'a10', 'a5']);
  });

  it('the one from before going back to an older save', () => {
    const back = { course: 'a2', leaving: true };
    expect(saveAll(at(5), at(6, { leaving: true }), at(7, back), at(8, back))).toEqual([
      ...['a8', 'a6'],
    ]);
  });
});
