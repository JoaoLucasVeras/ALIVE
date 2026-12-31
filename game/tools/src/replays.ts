import type { GameData } from '@alive/data';
import type { Recording } from '@alive/sim';
import {
  playRecording,
  readRecording,
  RecordingError,
  replayDifference,
  TICKS_PER_DAY,
} from '@alive/sim';

export interface CheckedReplay {
  /** What to print, line by line. */
  lines: string[];
  /** Why it is not the same, or was not played. */
  problem?: string;
  /** The game as it is played now. */
  replay?: Recording;
}

/** Plays a recording again and compares it. `anyVersion` also plays one from another version. */
export function checkReplay(file: Uint8Array, data: GameData, anyVersion = false): CheckedReplay {
  let game: Recording;
  try {
    game = readRecording(file, data, anyVersion);
  } catch (error) {
    if (!(error instanceof RecordingError)) throw error;
    return { lines: [], problem: error.message };
  }
  const { settings, ticks, commands } = game;
  const lines = [
    `World ${settings.seed}, ${ticks} ticks (${Math.floor(ticks / TICKS_PER_DAY)} days), ${commands.length} commands.`,
  ];
  const replay = playRecording(game, data);
  if (replay.final !== undefined) lines.push(`Fingerprint at the end: ${replay.final}`);
  if (replay.fault !== undefined) lines.push(`It ended with a fault: ${replay.fault}`);
  const problem = replayDifference(game, replay);
  if (problem === undefined) lines.push('The replay is the same as the game.');
  return { lines, replay, ...(problem !== undefined && { problem }) };
}
