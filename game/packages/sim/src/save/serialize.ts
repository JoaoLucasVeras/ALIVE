import { canonical } from '../canonical.ts';
import type { World } from '../world.ts';

/** The whole world as text. Equal worlds give the same text, the one `hashWorld` reads too. */
export function serialize(world: World): string {
  return canonical(world);
}

/** The world back from its text. Only for text from `serialize`: nothing is checked. */
export function deserialize(text: string): World {
  return JSON.parse(text) as World;
}
