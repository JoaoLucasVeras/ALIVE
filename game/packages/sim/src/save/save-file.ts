import type { GameData } from '@alive/data';
import { fnv1a64Bytes } from '@alive/data/hash';
import type { World } from '../world.ts';
import { compareVersions, GAME_VERSION } from './game-version.ts';
import { gunzip, gzip } from './gzip.ts';
import { SaveError } from './save-error.ts';
import { deserialize, serialize } from './serialize.ts';

// Part of every browser and of Node.js, but not of the plain language this package is checked with.
declare const TextEncoder: new () => { encode(text: string): Uint8Array };
declare const TextDecoder: new () => { decode(bytes: Uint8Array): string };

/**
 * A save file is four parts. The first three are a line of text each, so any version of the game
 * can tell which version made a file. Never change them.
 *
 *     ALIVE save
 *     <fingerprint of everything after this line>
 *     {"game":"0.2.0","data":"<fingerprint of the design data>"}
 *     <the text of the world, compressed with gzip>
 */
const TITLE = 'ALIVE save\n';
const PRINT_LENGTH = 16;
const NEW_LINE = 10;

interface MadeBy {
  game: string;
  data: string;
}

/** Turns a world into a small file. The world is not changed. `data` is what it was made with. */
export async function saveWorld(world: World, data: GameData): Promise<Uint8Array> {
  const madeBy: MadeBy = { game: GAME_VERSION, data: printOf(data) };
  const rest = join(toBytes(`${JSON.stringify(madeBy)}\n`), await gzip(toBytes(serialize(world))));
  return join(toBytes(`${TITLE}${fnv1a64Bytes(rest)}\n`), rest);
}

/**
 * Brings a world back exactly as it was saved. Throws a `SaveError`, with a message for the player,
 * when the file is damaged or was made by another version of the game.
 */
export async function loadWorld(file: Uint8Array, data: GameData): Promise<World> {
  const start = TITLE.length + PRINT_LENGTH + 1;
  if (toText(file.subarray(0, TITLE.length)) !== TITLE) throw new SaveError('not a save');
  const rest = file.subarray(start);
  if (toText(file.subarray(TITLE.length, start)) !== `${fnv1a64Bytes(rest)}\n`) {
    throw new SaveError('damaged');
  }
  const end = rest.indexOf(NEW_LINE);
  const madeBy = JSON.parse(toText(rest.subarray(0, end))) as MadeBy;
  const age = compareVersions(madeBy.game, GAME_VERSION);
  if (age < 0) throw new SaveError('older version', madeBy.game);
  if (age > 0) throw new SaveError('newer version', madeBy.game);
  if (madeBy.data !== printOf(data)) throw new SaveError('other build', madeBy.game);
  return deserialize(toText(await gunzip(rest.subarray(end + 1))));
}

const printOf = (data: GameData): string => fnv1a64Bytes(toBytes(JSON.stringify(data)));
const toBytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const toText = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);

function join(first: Uint8Array, second: Uint8Array): Uint8Array {
  const both = new Uint8Array(first.length + second.length);
  both.set(first);
  both.set(second, first.length);
  return both;
}
