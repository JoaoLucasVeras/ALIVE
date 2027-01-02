import type { Fx } from './fx.ts';
import { fx } from './fx.ts';
import type { Habits } from './ai/way-of-life.ts';
import { habitsOf } from './ai/way-of-life.ts';
import type { Guidance } from './guidance.ts';
import { startingGuidance } from './guidance.ts';
import type { OpeningChoices } from './opening.ts';
import { applyOpening } from './opening.ts';

/** How a whole people is organised. Everybody begins as a band, and nobody gets further yet. */
export const STAGES = ['band', 'tribe', 'chiefdom', 'kingdom', 'empire'] as const;
export type Stage = (typeof STAGES)[number];

/** One people. The systems that fill in the empty fields come in later steps. */
export interface Civilisation {
  id: number;
  /** Chosen in the opening story. Empty for a people that was given none. */
  name: string;
  stage: Stage;
  focus: Guidance['focus'];
  wayOfLife: Guidance['wayOfLife'];
  orders: Guidance['orders'];
  /** How its people really live. A change to the way of life takes a season to settle in. */
  habits: Habits;
  /** Ids of the technologies it knows, sorted. */
  technologies: string[];
  /** What it is learning, how far it is, and what comes after it, for which it gathers the goods. */
  research: { technology: string | null; done: Fx; next: string | null };
  /** When its last scout set off, as a day, and whether a scout would find nothing new within reach. */
  scouting: { left: number | null; nothingNew: boolean };
  /** Its trust in each civilisation it has met, sorted by civilisation. */
  trust: { civ: number; value: Fx }[];
  /** Peoples who share their maps with it, sorted. An alliance fills this in for both sides. */
  mapsFrom: number[];
}

/**
 * A people that knows nothing yet, and starts with its own name, priorities and way of life. Without
 * choices it has no name, everything is Normal, and it has the middle choice everywhere.
 */
export function createCivilisation(id: number, choices: OpeningChoices = {}): Civilisation {
  const { focus, wayOfLife } = applyOpening(choices);
  return {
    id,
    name: choices.name ?? '',
    stage: 'band',
    focus,
    wayOfLife,
    orders: [],
    habits: habitsOf(wayOfLife),
    technologies: [],
    research: { technology: null, done: fx(0), next: null },
    scouting: { left: null, nothingNew: false },
    trust: [],
    mapsFrom: [],
  };
}

/** What the rules for commands need to know of a people. Later steps add offers, decisions and deals. */
export function guidanceOf({ focus, wayOfLife, orders }: Civilisation): Guidance {
  return { ...startingGuidance(), focus, wayOfLife, orders };
}

/** A band holds only the land it stands on. From the tribe on, a people has a border around its places. */
export const hasBorder = ({ stage }: Pick<Civilisation, 'stage'>): boolean => stage !== 'band';
