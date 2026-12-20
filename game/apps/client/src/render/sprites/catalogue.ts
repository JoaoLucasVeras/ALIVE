import { BUILDINGS } from './buildings.ts';
import { FROM_MOCKUP } from './mockup.ts';
import { NATURE } from './nature.ts';
import { RESOURCE_ICONS } from './resource-icons.ts';
import { ROLE_ICONS, TIER_ICONS } from './settlement-icons.ts';
import type { Sprite } from './sprite.ts';

/** Icons get a prefix, so the stone icon can never be mixed up with something on the map. */
function prefixed<P extends string, K extends string>(
  prefix: P,
  sprites: Record<K, Sprite>,
): Record<`${P}:${K}`, Sprite> {
  return Object.fromEntries(
    Object.entries(sprites).map(([name, sprite]) => [`${prefix}:${name}`, sprite]),
  ) as Record<`${P}:${K}`, Sprite>;
}

export const SPRITE_GROUPS = {
  'On the map, from the mockup': FROM_MOCKUP,
  'New, for later steps': { ...NATURE, ...BUILDINGS },
  Resources: prefixed('resource', RESOURCE_ICONS),
  'Settlement tiers': prefixed('tier', TIER_ICONS),
  'Settlement roles': prefixed('role', ROLE_ICONS),
};

export const SPRITES = {
  ...FROM_MOCKUP,
  ...NATURE,
  ...BUILDINGS,
  ...SPRITE_GROUPS.Resources,
  ...SPRITE_GROUPS['Settlement tiers'],
  ...SPRITE_GROUPS['Settlement roles'],
};

export type SpriteName = keyof typeof SPRITES;
export const SPRITE_NAMES = Object.keys(SPRITES) as SpriteName[];
