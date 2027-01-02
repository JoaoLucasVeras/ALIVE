import { BUILDINGS } from './buildings.ts';
import { LOADS, TOOLS } from './carried.ts';
import { GOING_UP } from './going-up.ts';
import { LEFT_EMPTY } from './left-empty.ts';
import { FROM_MOCKUP } from './mockup.ts';
import { NATURE } from './nature.ts';
import { IN_HARD_TIMES } from './hard-times.ts';
import { LOOKS, PEOPLE, personAt } from './people.ts';
import { RESOURCE_ICONS } from './resource-icons.ts';
import { ROLE_ICONS, STAGE_ICONS, TIER_ICONS } from './settlement-icons.ts';
import type { Sprite } from './sprite.ts';
import { IN_WARM_LAND } from './seasonal.ts';
import { TOWNS } from './towns.ts';
import { WILD } from './wild.ts';
import { WORKSHOPS } from './workshops.ts';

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
  'Stone era camp, from mockup 0.1': FROM_MOCKUP,
  'People, from mockup 0.1': Object.fromEntries(
    LOOKS.map((_, i) => [`person ${i + 1}`, PEOPLE[personAt(i, undefined)]]),
  ),
  'New: Stone era workshops': WORKSHOPS,
  'New: buildings going up': GOING_UP,
  'New: tools and loads': { ...prefixed('tool', TOOLS), ...prefixed('load', LOADS) },
  'New: villages and towns': TOWNS,
  'Trees, hills and mountains': { ...WILD, ...NATURE },
  'New: droughts and floods': IN_HARD_TIMES,
  'New: land left empty': LEFT_EMPTY,
  'New: for later steps': BUILDINGS,
  Resources: prefixed('resource', RESOURCE_ICONS),
  'Settlement tiers': prefixed('tier', TIER_ICONS),
  'Stages of a people': prefixed('stage', STAGE_ICONS),
  'Settlement roles': prefixed('role', ROLE_ICONS),
};

export const SPRITES = {
  ...FROM_MOCKUP,
  ...PEOPLE,
  ...TOWNS,
  ...NATURE,
  ...WILD,
  ...BUILDINGS,
  ...WORKSHOPS,
  ...GOING_UP,
  ...LEFT_EMPTY,
  ...IN_WARM_LAND,
  ...IN_HARD_TIMES,
  ...SPRITE_GROUPS['New: tools and loads'],
  ...SPRITE_GROUPS.Resources,
  ...SPRITE_GROUPS['Settlement tiers'],
  ...SPRITE_GROUPS['Settlement roles'],
};

export type SpriteName = keyof typeof SPRITES;
export const SPRITE_NAMES = Object.keys(SPRITES) as SpriteName[];
