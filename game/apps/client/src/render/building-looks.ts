import type { SpriteName } from './sprites/catalogue.ts';
import type { Terrain } from './sample-map.ts';

/** How a building is drawn, and where it wants to stand. */
export interface BuildingLook {
  /** Left out where no look is approved yet. Its place stays open until there is one. */
  name?: SpriteName;
  size: number;
  /** Half of the ground it needs. */
  room: number;
  /** What it stands towards, the best first. Without one it stands close to the fire. */
  towards?: readonly (Terrain | 'river')[];
}

const WORKSHOP = 0.6;

/** What every building without a look of its own gets. */
const UNKNOWN: BuildingLook = { size: WORKSHOP, room: 12 };

/**
 * The workshops of the Stone era were approved on 2026-12-31. The others are from mockup 0.2. Only
 * the drawing is decided here; what a building does and costs comes from the design data.
 */
const LOOKS: Readonly<Record<string, BuildingLook>> = {
  house: { name: 'hut', size: 0.62, room: 11 },
  storehouse: { name: 'storehouse', size: 0.95, room: 12 },
  // Stone lies in the hills, fish and reeds in the water, and wood in the forest.
  knappers_hut: { name: 'knappersHut', size: WORKSHOP, room: 13, towards: ['hills', 'mountain'] },
  weaver_hut: { name: 'weaverHut', size: WORKSHOP, room: 15, towards: ['wetland', 'river'] },
  tannery: { name: 'tannery', size: WORKSHOP, room: 15, towards: ['river', 'water'] },
  smokehouse: { name: 'smokehouse', size: WORKSHOP, room: 14, towards: ['water', 'river'] },
  charcoal_kiln: { name: 'charcoalKiln', size: WORKSHOP, room: 14, towards: ['forest'] },
  market: { name: 'market', size: 0.7, room: 11 },
  kiln: { name: 'kiln', size: 0.8, room: 9, towards: ['river'] },
  smithy: { name: 'smithy', size: 0.85, room: 11 },
  landmark: { name: 'landmark', size: 1.1, room: 21 },
  sawmill: { ...UNKNOWN, towards: ['forest'] },
};

export const lookOf = (building: string): BuildingLook => LOOKS[building] ?? UNKNOWN;
