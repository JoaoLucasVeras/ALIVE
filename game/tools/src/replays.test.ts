import { readdirSync, readFileSync } from 'node:fs';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { readRecording, writeRecording } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { checkReplay } from './replays.ts';

const data = loadGameData(gameData);
const folder = new URL('../replays/', import.meta.url);
const games = readdirSync(folder).map((name) => ({
  name,
  file: readFileSync(new URL(name, folder)),
}));

describe('the recorded games', () => {
  it('are two', () => expect(games).toHaveLength(2));

  it.each(games)('$name comes to the same', ({ file }) => {
    const { problem, lines, replay } = checkReplay(file, data);
    expect(problem).toBeUndefined();
    expect(lines.at(-1)).toBe('The replay is the same as the game.');
    expect(lines).toContain(`Fingerprint at the end: ${replay?.final}`);
  });

  it('are told apart from a game that comes to something else', () => {
    const [first] = games;
    if (!first) throw new Error('No recorded game');
    const game = readRecording(first.file, data);
    const wrong = writeRecording({ ...game, days: game.days.with(2, 'other') }, data);
    expect(checkReplay(wrong, data).problem).toBe('The replay is different from day 3 on.');
  });

  it('say why a file cannot be played', () => {
    expect(checkReplay(new Uint8Array(), data)).toEqual({
      lines: [],
      problem: 'This file is not an ALIVE recording, or its beginning is damaged.',
    });
  });
});
