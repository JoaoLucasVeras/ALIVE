import type { OrderKind } from './commands.ts';

export const FOCUS_AREAS = [
  'expansion',
  'exploration',
  'trade',
  'diplomacy',
  'technology',
  'culture',
] as const;
export type FocusArea = (typeof FOCUS_AREAS)[number];

export const FOCUS_LEVELS = ['low', 'normal', 'high'] as const;
export type FocusLevel = (typeof FOCUS_LEVELS)[number];
export const MAX_HIGH_AREAS = 2;

export const LIFE_AREAS = ['work', 'food', 'land', 'learning', 'newcomers', 'neighbours'] as const;
export type LifeArea = (typeof LIFE_AREAS)[number];

/** Each area has three choices, in the order the panel lists them. */
export const LIFE_CHOICES = [0, 1, 2] as const;
export type LifeChoice = (typeof LIFE_CHOICES)[number];

export const ORDER_SLOTS = 3;

/** What one player has asked for, and what is waiting for an answer. Plain data. */
export interface Guidance {
  focus: Record<FocusArea, FocusLevel>;
  wayOfLife: Record<LifeArea, LifeChoice>;
  /** Orders that take up a slot, oldest first. */
  orders: { id: number; order: OrderKind }[];
  /** Orders that can be given now. */
  onOffer: OrderKind[];
  /** The decision card that is waiting, and how many options it has. */
  decision?: { id: number; options: number };
  /** Ids of the deals offered to this player and not yet answered. */
  openDeals: number[];
  /** Ids of the regions this civilisation has seen. */
  knownRegions: number[];
  /** Civilisations it has met, and whether they are Contacts or closer. */
  met: { civ: number; contacts: boolean }[];
  /** The only player in single player, or the host in multiplayer. */
  setsSpeed: boolean;
}

/** The start of a game: everything Normal, and the middle choice everywhere. */
export function startingGuidance(): Guidance {
  return {
    focus: {
      expansion: 'normal',
      exploration: 'normal',
      trade: 'normal',
      diplomacy: 'normal',
      technology: 'normal',
      culture: 'normal',
    },
    wayOfLife: { work: 1, food: 1, land: 1, learning: 1, newcomers: 1, neighbours: 1 },
    orders: [],
    onOffer: [],
    openDeals: [],
    knownRegions: [],
    met: [],
    setsSpeed: true,
  };
}
