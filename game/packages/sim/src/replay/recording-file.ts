import type { GameData } from '@alive/data';
import { openFile, signFile, toBytes, toText } from '../save/signed-file.ts';
import { RecordingError } from './recording-error.ts';
import type { Recording } from './recording.ts';

/** The first line of a recording. The content is plain JSON, so a person can read it too. */
const TITLE = 'ALIVE recording';

/** Turns a recording into a file. `data` is what the game was played with. */
export function writeRecording(recording: Recording, data: GameData): Uint8Array {
  return signFile(TITLE, toBytes(`${JSON.stringify(recording)}\n`), data);
}

/**
 * Reads a recording. Throws a `RecordingError`, with a message for the player, when the file is
 * damaged or was made by another version of the game, whose rules would play it out differently.
 * `anyVersion` reads it all the same, for the tool that plays the saved games again after a change.
 */
export function readRecording(file: Uint8Array, data: GameData, anyVersion = false): Recording {
  const opened = openFile(TITLE, file, data, anyVersion);
  if ('problem' in opened) {
    const { problem, madeBy } = opened;
    throw new RecordingError(problem === 'wrong kind' ? 'not a recording' : problem, madeBy);
  }
  return JSON.parse(toText(opened.content)) as Recording;
}
