import { describe, expect, it } from 'vitest';
import { fileName, fileSize, lastSaved, savedDay, savedWhen } from './save-words.ts';

const time = (...parts: [number, number, number, number, number]): number =>
  new Date(...parts).getTime();
const now = time(2027, 0, 1, 14, 5);

describe('how a save is told', () => {
  it.each([
    [now - 30_000, 'Just now'],
    [time(2027, 0, 1, 0, 3), 'Today 00:03'],
    [time(2026, 11, 31, 23, 59), 'Yesterday 23:59'],
    [time(2026, 11, 30, 20, 15), '30 December 20:15'],
    [time(2026, 1, 3, 9, 30), '3 February 2026 09:30'],
    [now + 120_000, 'Today 14:07'],
  ])('when it was: %i', (at, words) => {
    expect(savedWhen(at, now)).toBe(words);
  });

  it('how long ago', () => {
    expect(lastSaved(undefined, now)).toBe('Not saved yet.');
    expect(lastSaved(now - 59_000, now)).toBe('Last saved just now.');
    expect(lastSaved(now - 60_000, now)).toBe('Last saved 1 minute ago.');
    expect(lastSaved(now - 185_000, now)).toBe('Last saved 3 minutes ago.');
    expect(lastSaved(time(2027, 0, 1, 12, 0), now)).toBe('Last saved: Today 12:00.');
  });

  it('the day, the size and the name of its file', () => {
    const date = { year: 8, season: 'Autumn', day: 1 } as const;
    expect(savedDay({ date, count: 1200 })).toBe('Year 8 · Autumn 1 · 1,200 people');
    expect([0, 69_000, 3_400_000].map(fileSize)).toEqual(['1 KB', '67 KB', '3.2 MB']);
    expect(fileName('Ashvale', 8, 'save')).toBe('Ashvale, year 8.alive-save');
    expect(fileName('..São/João: 文明?\n', 1, 'recording')).toBe(
      'SãoJoão 文明, year 1.alive-recording',
    );
    expect(fileName('???', 2, 'save')).toBe('ALIVE, year 2.alive-save');
  });
});
