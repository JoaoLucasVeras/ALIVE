import type { GameData } from '@alive/data';
import type { World } from '../world.ts';
import { compareVersions, GAME_VERSION } from './game-version.ts';
import { gunzip, gzip } from './gzip.ts';
import { SaveError } from './save-error.ts';
import { deserialize, serialize } from './serialize.ts';
import { openFile, signFile, toBytes, toText } from './signed-file.ts';

/**
 * The first line of a save. The content is compressed with gzip. It is the text of the world, which
 * is a single line, and after it, on a line of its own, what whoever runs the world keeps beside it.
 */
const TITLE = 'ALIVE save';

/**
 * Turns a world into a small file. The world is not changed. `data` is what it was made with.
 * `beside` is plain data that is no part of the world, such as its recording. It comes back from
 * `loadSave` as it was.
 */
export async function saveWorld(
  world: World,
  data: GameData,
  beside?: unknown,
): Promise<Uint8Array> {
  const more = beside === undefined ? '' : `\n${JSON.stringify(beside)}`;
  return signFile(TITLE, await gzip(toBytes(serialize(world) + more)), data);
}

/**
 * Brings a world back exactly as it was saved, with what was kept beside it. Throws a `SaveError`,
 * with a message for the player, when the file is damaged or was made by another version of the game.
 */
export async function loadSave(
  file: Uint8Array,
  data: GameData,
): Promise<{ world: World; beside?: unknown }> {
  const opened = openFile(TITLE, file, data);
  if ('problem' in opened) {
    const { problem, madeBy } = opened;
    throw new SaveError(problem === 'wrong kind' ? 'not a save' : problem, madeBy);
  }
  const text = toText(await gunzip(opened.content));
  const end = text.indexOf('\n');
  if (end < 0) return { world: deserialize(text) };
  return { world: deserialize(text.slice(0, end)), beside: JSON.parse(text.slice(end + 1)) };
}

/** Only the world of a save. */
export async function loadWorld(file: Uint8Array, data: GameData): Promise<World> {
  return (await loadSave(file, data)).world;
}

/** Why a save from this version cannot be loaded, told without opening it. Undefined when it can. */
export function otherVersion(madeBy: string): SaveError | undefined {
  const age = compareVersions(madeBy, GAME_VERSION);
  if (age === 0) return undefined;
  return new SaveError(age < 0 ? 'older version' : 'newer version', madeBy);
}
