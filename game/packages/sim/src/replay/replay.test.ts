import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { fnv1a64Bytes } from '@alive/data/hash';
import { describe, expect, it } from 'vitest';
import type { Command } from '../commands.ts';
import { fx } from '../fx.ts';
import { DailyFingerprint, hashWorld } from '../hash-world.ts';
import { toBytes, toText } from '../save/signed-file.ts';
import { startGame } from '../start-game.ts';
import { step } from '../step.ts';
import type { System } from '../system.ts';
import { SYSTEMS } from '../systems/index.ts';
import type { WorldSettings } from '../world.ts';
import { RecordingError } from './recording-error.ts';
import { readRecording, writeRecording } from './recording-file.ts';
import type { Recording } from './recording.ts';
import { Recorder } from './recording.ts';
import { playRecording, Replay, replayDifference } from './replay.ts';

const data = loadGameData(gameData);
const settings: WorldSettings = { seed: 48, civilisations: 3, size: 'small', shape: 'islands' };
const COMMANDS: Record<number, Command[]> = {
  0: [{ type: 'SetFocus', area: 'exploration', level: 'high', civ: 0 }],
  19: [{ type: 'SetWayOfLife', area: 'land', choice: 2, civ: 2 }],
  20: [
    { type: 'Dummy', slot: 0, amount: fx(4) },
    { type: 'Dummy', slot: 0, amount: fx(-9) },
  ],
  // Not allowed: no such people, and no such slot.
  50: [
    { type: 'SetFocus', area: 'trade', level: 'low', civ: 9 },
    { type: 'Dummy', slot: 7, amount: fx(1) },
  ],
};

/** Plays a game with nothing of the replay's code but the recorder. */
function playGame(ticks = 90, commands = COMMANDS): Recording {
  const world = startGame(settings, data);
  const [recorder, print] = [new Recorder(settings), new DailyFingerprint(world)];
  while (world.tick < ticks) {
    const given = commands[world.tick] ?? [];
    for (const command of given) recorder.command(world, command);
    step(world, data, given);
    const code = print.afterStep(world);
    if (code !== undefined) recorder.day(code);
  }
  expect(recorder.upTo(world).final).toBe(hashWorld(world));
  return recorder.upTo(world);
}
const game = playGame();
const through = (recording: Recording): Recording =>
  readRecording(writeRecording(recording, data), data);

describe('a recorded game', () => {
  it('comes to the same when it is played again from its file', () => {
    expect(through(game)).toEqual(game);
    expect(game.days).toHaveLength(4);
    const replay = playRecording(through(game), data);
    expect(replay).toEqual(game);
    expect(replayDifference(game, replay)).toBeUndefined();
  });

  it.each([0, 1, 20, 51])('that ended after %i ticks too', (ticks) => {
    const short = playGame(ticks);
    expect(playRecording(through(short), data)).toEqual(short);
  });

  it('carries out a command that came after the last tick', () => {
    const recorder = new Recorder(settings);
    const world = startGame(settings, data);
    const last: Command = { type: 'SetFocus', area: 'culture', level: 'low', civ: 1 };
    recorder.command(world, last);
    const people = world.civilisations[1];
    if (people) people.focus.culture = 'low';
    const recording = recorder.upTo(world);
    expect(playRecording(recording, data)).toEqual(recording);
  });

  it('can be played one tick at a time, and compared on the way', () => {
    const replay = new Replay(game, data);
    for (let i = 0; i < 45; i++) expect(replay.tick()).toBe(true);
    expect(replay.world.tick).toBe(45);
    expect(replay.played().days).toEqual(game.days.slice(0, 2));
    while (replay.tick());
    expect(replay.tick()).toBe(false);
    expect(replay.played()).toEqual(game);
  });

  it('is only a few kilobytes', () => {
    expect(writeRecording(game, data).length).toBeLessThan(2000);
  });
});

describe('a replay that is not the same', () => {
  const differs = (changed: Partial<Recording>, systems?: readonly System[]) =>
    replayDifference(game, playRecording({ ...game, ...changed }, data, systems && { systems }));

  it('names the first day that differs', () => {
    const later = game.commands.map((row) => (row.tick === 20 ? { ...row, tick: 40 } : row));
    expect(differs({ commands: later.slice(0, 4) })).toBe('The replay is different from day 2 on.');
    expect(differs({ settings: { ...settings, seed: 49 } })).toContain('from day 1 on');
  });

  it('notices a difference after the last whole day, and another length', () => {
    const extra = { tick: 85, command: { type: 'Dummy', slot: 1, amount: fx(1) } } as const;
    expect(differs({ commands: [...game.commands, extra] })).toBe(
      'The replay is different at its end, on day 5.',
    );
    expect(differs({ ticks: 60 })).toContain('at its end');
  });

  it('notices one rule that changed', () => {
    const changed: System = {
      name: 'changed',
      every: 'tick',
      run(world) {
        if (world.tick === 60) world.dummy[3] = fx(1);
      },
    };
    expect(differs({}, [...SYSTEMS, changed])).toBe('The replay is different from day 4 on.');
  });

  it('says when the rules break, and on which day', () => {
    const broken: System = {
      name: 'broken',
      every: 'tick',
      run(world) {
        // The fingerprint finds a fraction, not the rule itself.
        if (world.tick === 40) world.dummy[0] = 0.5 as never;
      },
    };
    expect(differs({}, [...SYSTEMS, broken])).toMatch(
      /^The replay stopped on day 3: .*whole number/,
    );
    const recording = playRecording(game, data, { systems: [...SYSTEMS, broken] });
    expect(recording).not.toHaveProperty('final');
    const again = playRecording(through(recording), data, { systems: [...SYSTEMS, broken] });
    expect(again).toEqual(recording);
    expect(replayDifference(recording, playRecording(recording, data))).toContain(
      'did not happen again',
    );
  });
});

describe('a recording that cannot be played is refused', () => {
  const file = writeRecording(game, data);
  const text = toText(file);
  const problemOf = (bytes: Uint8Array, design = data): string => {
    try {
      readRecording(bytes, design);
      return 'read';
    } catch (error) {
      if (!(error instanceof RecordingError)) throw error;
      return error.problem;
    }
  };
  /** The same file, as another version would have signed it. */
  const from = (version: string): Uint8Array => {
    const rest = text
      .split('\n')
      .slice(2)
      .join('\n')
      .replace(/"game":"[^"]*"/, `"game":"${version}"`);
    const bytes = toBytes(rest);
    return toBytes(`ALIVE recording\n${fnv1a64Bytes(bytes)}\n${rest}`);
  };

  it('with any byte changed, or cut short', () => {
    for (let i = 0; i < file.length; i++) {
      const expected = i < 'ALIVE recording\n'.length ? 'not a recording' : 'damaged';
      const bad = file.slice();
      bad[i] = (file[i] ?? 0) ^ 1;
      expect(problemOf(bad), `byte ${i}`).toBe(expected);
      expect(problemOf(file.subarray(0, i)), `${i} bytes`).toBe(expected);
    }
  });

  it('from an older or a newer version, with a plain message', () => {
    const old = from('0.2.0');
    expect(problemOf(old)).toBe('older version');
    expect(() => readRecording(old, data)).toThrow(
      /^This recording is from an older version of the game, 0\.2\.0\. This is version .*, which cannot play it\.$/,
    );
    expect(problemOf(from('9.0.0'))).toBe('newer version');
    expect(readRecording(old, data, true)).toEqual(game);
  });

  it('of the same version with other design numbers', () => {
    const changed = JSON.parse(JSON.stringify(data)) as typeof data;
    changed.defaults.time.daysPerSeason += 1;
    expect(problemOf(file, changed)).toBe('other build');
    expect(problemOf(file)).toBe('read');
  });

  it('or a save', () => {
    expect(problemOf(toBytes(text.replace('recording', 'save')))).toBe('not a recording');
  });
});
