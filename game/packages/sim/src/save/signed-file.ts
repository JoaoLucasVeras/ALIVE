import type { GameData } from '@alive/data';
import { fnv1a64Bytes } from '@alive/data/hash';
import { compareVersions, GAME_VERSION } from './game-version.ts';

// Part of every browser and of Node.js, but not of the plain language this package is checked with.
declare const TextEncoder: new () => { encode(text: string): Uint8Array };
declare const TextDecoder: new () => { decode(bytes: Uint8Array): string };

/*
 * Every file the game makes is four parts. The first three are a line of text each, so any version
 * of the game can tell which version made a file. Never change them.
 *
 *     ALIVE save
 *     <fingerprint of everything after this line>
 *     {"game":"0.3.0","data":"<fingerprint of the design data>"}
 *     <the content>
 */
const PRINT_LENGTH = 16;
const NEW_LINE = 10;

interface MadeBy {
  game: string;
  data: string;
}

export type FileProblem =
  'wrong kind' | 'damaged' | 'older version' | 'newer version' | 'other build';

/** What is in a file, or why it cannot be used. `madeBy` is the version that made it, once known. */
export type Opened = { content: Uint8Array } | { problem: FileProblem; madeBy?: string };

/** Puts the title, the fingerprint and the version in front of the content. */
export function signFile(title: string, content: Uint8Array, data: GameData): Uint8Array {
  const madeBy: MadeBy = { game: GAME_VERSION, data: printOf(data) };
  const rest = join(toBytes(`${JSON.stringify(madeBy)}\n`), content);
  return join(toBytes(`${title}\n${fnv1a64Bytes(rest)}\n`), rest);
}

/**
 * Checks a file and takes its content out. `anyVersion` also opens the files of other versions, for
 * tools that make them new again.
 */
export function openFile(
  title: string,
  file: Uint8Array,
  data: GameData,
  anyVersion = false,
): Opened {
  const start = title.length + 1 + PRINT_LENGTH + 1;
  if (toText(file.subarray(0, title.length + 1)) !== `${title}\n`) return { problem: 'wrong kind' };
  const rest = file.subarray(start);
  if (toText(file.subarray(title.length + 1, start)) !== `${fnv1a64Bytes(rest)}\n`) {
    return { problem: 'damaged' };
  }
  const end = rest.indexOf(NEW_LINE);
  const { game: madeBy, data: numbers } = JSON.parse(toText(rest.subarray(0, end))) as MadeBy;
  if (!anyVersion) {
    const age = compareVersions(madeBy, GAME_VERSION);
    if (age < 0) return { problem: 'older version', madeBy };
    if (age > 0) return { problem: 'newer version', madeBy };
    if (numbers !== printOf(data)) return { problem: 'other build', madeBy };
  }
  return { content: rest.subarray(end + 1) };
}

/** Why a file cannot be used, in words for the player. */
export function tellProblem(
  { name, use, used }: { name: string; use: string; used: string },
  problem: FileProblem,
  madeBy: string,
): string {
  switch (problem) {
    case 'wrong kind':
      return `This file is not an ALIVE ${name}, or its beginning is damaged.`;
    case 'damaged':
      return `This ${name} is damaged, so it was not ${used}.`;
    case 'older version':
    case 'newer version': {
      const age = problem === 'older version' ? 'an older' : 'a newer';
      return `This ${name} is from ${age} version of the game, ${madeBy}. This is version ${GAME_VERSION}, which cannot ${use} it.`;
    }
    case 'other build':
      return `This ${name} is from another build of version ${madeBy}, with other design numbers, so it cannot be ${used}.`;
  }
}

const printOf = (data: GameData): string => fnv1a64Bytes(toBytes(JSON.stringify(data)));
export const toBytes = (text: string): Uint8Array => new TextEncoder().encode(text);
export const toText = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);

function join(first: Uint8Array, second: Uint8Array): Uint8Array {
  const both = new Uint8Array(first.length + second.length);
  both.set(first);
  both.set(second, first.length);
  return both;
}
