import type { Fx } from './fx.ts';
import { fx } from './fx.ts';

export const TIERS = ['camp', 'village', 'town', 'city'] as const;
export type Tier = (typeof TIERS)[number];

/** One place where people live. The systems that fill in the empty fields come in later steps. */
export interface Settlement {
  id: number;
  /** Null for an independent people. */
  civ: number | null;
  name: string;
  tier: Tier;
  /** The regions it covers, oldest first. The first is its centre. */
  regions: number[];
  people: Fx;
  roles: string[];
  /** Ids from the design data. Two of the same building are listed twice. */
  buildings: string[];
  jobs: { job: string; workers: number }[];
  /** The store it shares with the places its roads reach. */
  store: number | null;
}

/** An empty camp on one region. */
export function createSettlement(id: number, civ: number | null, region: number): Settlement {
  return {
    id,
    civ,
    name: '',
    tier: 'camp',
    regions: [region],
    people: fx(0),
    roles: [],
    buildings: [],
    jobs: [],
    store: null,
  };
}
