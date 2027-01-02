import type { FoodGroup } from '@alive/data';
import type { Site } from './construction.ts';
import type { Making } from './crafting.ts';
import type { Fx } from './fx.ts';
import { fx } from './fx.ts';
import type { Workers, WorkPlan } from './jobs.ts';
import type { Reason } from './ai/reason.ts';
import type { RoadPlan } from './road-plan.ts';

export const TIERS = ['camp', 'village', 'town', 'city'] as const;
export type Tier = (typeof TIERS)[number];

export interface RoleChange {
  from: string;
  to: string;
  /** Days until it is done. */
  days: number;
}

/** One place where people live. The systems that fill in the empty fields come in later steps. */
export interface Settlement {
  id: number;
  /** Null for an independent people. */
  civ: number | null;
  name: string;
  tier: Tier;
  /** The regions it covers, oldest first. The first is its centre. */
  regions: number[];
  /** Days of work on the next region. 0 while it needs none. */
  spreadDays: number;
  people: Fx;
  /** How many of them are on the way somewhere, as scouts are. They still eat and live here, but do no work. */
  away: number;
  /** What it is good at, the most important first. Ids from the design data. */
  roles: string[];
  /** The role it is giving up for another. Until then the old one counts. */
  newRole: RoleChange | null;
  /** Ids from the design data. Two of the same building are listed twice. */
  buildings: string[];
  /** What it wants to build, the most important first. A finished one moves to `buildings`. */
  sites: Site[];
  /** The road that its people are laying to another place of theirs. */
  road: RoadPlan | null;
  /** What its people want done. Their AI fills this in every day. Without a plan nobody works. */
  plan: WorkPlan;
  /** Why they want it, the most important first. The advisors will tell it. */
  reasons: Reason[];
  /** Who does what today, in the order of the plan. */
  jobs: Workers[];
  /** How fast everybody works today: 1 by hand, and more with tools. */
  workRate: Fx;
  /** The goods being made here, sorted by recipe. A batch that has begun stays until it is done. */
  making: Making[];
  /** Days in a row without enough to eat. 0 when fed. */
  hungryDays: number;
  /** The food groups people ate from today: staples, protein, extras. Empty when they were not fed. */
  foodGroups: FoodGroup[];
  /** The store it shares with the places its roads reach. Without one nobody eats, starves or is born yet. */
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
    spreadDays: 0,
    people: fx(0),
    away: 0,
    roles: [],
    newRole: null,
    buildings: [],
    sites: [],
    road: null,
    plan: [],
    reasons: [],
    jobs: [],
    workRate: fx(1),
    making: [],
    hungryDays: 0,
    foodGroups: [],
    store: null,
  };
}
