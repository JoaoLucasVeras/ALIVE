import { canonical } from './canonical.ts';
import { fnv1a64 } from '@alive/data/hash';
import type { World } from './world.ts';

/** A short fingerprint of the whole state. Equal worlds have equal fingerprints. */
export function hashWorld(world: World): string {
  return fnv1a64(canonical(world));
}
