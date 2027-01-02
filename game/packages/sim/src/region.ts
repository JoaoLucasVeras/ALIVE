import type { Land } from '@alive/mapgen';
import { isWater } from '@alive/mapgen';
import { FULL_FERTILITY } from './farmland.ts';
import type { Fx } from './fx.ts';
import { fx } from './fx.ts';

/** How well a civilisation knows a region. Kept as a number, because there are so many. */
export const FOG = {
  /** Never seen. */
  unknown: 0,
  /** Seen before: the land is known, but not who holds it today. */
  seen: 1,
  /** In sight now. */
  visible: 2,
} as const;
export type Fog = (typeof FOG)[keyof typeof FOG];

export interface Claim {
  civ: number;
  /** Above zero. A claim that falls to zero is taken off the list. */
  strength: Fx;
}

/** A region: what nature made of it, and what people have done with it. */
export interface Region extends Land {
  /** The civilisation that holds it. */
  owner: number | null;
  /** Everyone with a claim here, sorted by civilisation. */
  claims: Claim[];
  /** One entry for each civilisation, in id order. */
  fog: Fog[];
  /** How good its soil is for farming, from 0 to 1, or more after a flood. Always 0 for water. */
  fertility: Fx;
  /** Whether it was farmed today. Set by `farm`, and cleared when the day ends. */
  farmed: boolean;
}

/** Untouched land: nobody's, and not seen by anyone. Copies, so two worlds never share a list. */
export function createRegion(land: Land, civilisations: number): Region {
  return {
    ...land,
    mix: land.mix.map((part) => ({ ...part })),
    rivers: [...land.rivers],
    resources: [...land.resources],
    owner: null,
    claims: [],
    fog: Array.from({ length: civilisations }, () => FOG.unknown),
    fertility: isWater(land) ? fx(0) : FULL_FERTILITY,
    farmed: false,
  };
}

/** How strong a civilisation's claim on a region is. Zero when it has none. */
export function claimStrength(region: Region, civ: number): Fx {
  return region.claims.find((claim) => claim.civ === civ)?.strength ?? fx(0);
}

/** Sets a claim and keeps the list in order. Zero or less takes the claim away. */
export function setClaim(region: Region, civ: number, strength: Fx): void {
  const others = region.claims.filter((claim) => claim.civ !== civ);
  if (strength > 0) others.push({ civ, strength });
  region.claims = others.sort((a, b) => a.civ - b.civ);
}

/** Whether another people has a claim here too. Who gets contested land is settled by later steps. */
export const isContested = ({ claims }: { claims: readonly Claim[] }, civ: number): boolean =>
  claims.some((claim) => claim.civ !== civ);
