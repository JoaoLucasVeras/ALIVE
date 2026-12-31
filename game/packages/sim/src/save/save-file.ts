import type { GameData } from '@alive/data';
import type { World } from '../world.ts';
import { gunzip, gzip } from './gzip.ts';
import { SaveError } from './save-error.ts';
import { deserialize, serialize } from './serialize.ts';
import { openFile, signFile, toBytes, toText } from './signed-file.ts';

/** The first line of a save. The content is the text of the world, compressed with gzip. */
const TITLE = 'ALIVE save';

/** Turns a world into a small file. The world is not changed. `data` is what it was made with. */
export async function saveWorld(world: World, data: GameData): Promise<Uint8Array> {
  return signFile(TITLE, await gzip(toBytes(serialize(world))), data);
}

/**
 * Brings a world back exactly as it was saved. Throws a `SaveError`, with a message for the player,
 * when the file is damaged or was made by another version of the game.
 */
export async function loadWorld(file: Uint8Array, data: GameData): Promise<World> {
  const opened = openFile(TITLE, file, data);
  if ('problem' in opened) {
    const { problem, madeBy } = opened;
    throw new SaveError(problem === 'wrong kind' ? 'not a save' : problem, madeBy);
  }
  return deserialize(toText(await gunzip(opened.content)));
}
