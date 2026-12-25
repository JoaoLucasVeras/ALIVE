import type { Fx } from './fx.ts';
import type { FocusArea, FocusLevel, LifeArea, LifeChoice } from './guidance.ts';

/**
 * Everything a player can ask for. A command says what is wanted and never how it is done.
 * Its rules are checked in check-command.ts; a command that breaks one is ignored.
 */
export type PlayerCommand =
  | SetFocus
  | GiveOrder
  | CancelOrder
  | SetWayOfLife
  | AnswerDecision
  | ProposeDeal
  | RespondDeal
  | SetSpeed;

/** Sets how much one area matters. Rule: at most two areas are High. */
export interface SetFocus {
  type: 'SetFocus';
  area: FocusArea;
  level: FocusLevel;
}

/** The orders the Stone era camp of mockup 0.1 offers. Later steps add more. */
export const ORDER_KINDS = ['gatherFood', 'buildHuts', 'scoutEast'] as const;
export type OrderKind = (typeof ORDER_KINDS)[number];

/**
 * Starts an order. Rules: a slot is free; the same order is not already running; it is on offer
 * now; if it names a place, the civilisation knows that region.
 */
export interface GiveOrder {
  type: 'GiveOrder';
  order: OrderKind;
  /** The id of the region the order is about, if it is about a place. */
  region?: number;
}

/** Stops an order. Rule: it is running. */
export interface CancelOrder {
  type: 'CancelOrder';
  id: number;
}

/** Changes one area of daily life. Rule: the area has that choice. */
export interface SetWayOfLife {
  type: 'SetWayOfLife';
  area: LifeArea;
  choice: LifeChoice;
}

/** Picks an option on a decision card. Rules: that decision is waiting; it has that option. */
export interface AnswerDecision {
  type: 'AnswerDecision';
  id: number;
  option: number;
}

/** An amount of one good, by the good's id in the game data. */
export interface Goods {
  good: string;
  amount: Fx;
}

/**
 * Offers another civilisation goods for goods. Rules: we have met them; both sides give
 * something; every amount is above zero; a deal that repeats needs at least Contacts.
 */
export interface ProposeDeal {
  type: 'ProposeDeal';
  to: number;
  give: readonly Goods[];
  receive: readonly Goods[];
  repeats: 'once' | 'everySeason';
}

/** Answers an offer. Rule: it was made to us and is still open. */
export interface RespondDeal {
  type: 'RespondDeal';
  id: number;
  accept: boolean;
}

/** 0 is paused, 1 is normal, 2 is fast. */
export const SPEEDS = [0, 1, 2] as const;
export type Speed = (typeof SPEEDS)[number];

/** Rules: one of the speeds above; in multiplayer, only from the host. */
export interface SetSpeed {
  type: 'SetSpeed';
  speed: Speed;
}

/** Changes one of the dummy system's numbers. Exists only to test the tick loop. */
export interface DummyCommand {
  type: 'Dummy';
  slot: number;
  amount: Fx;
}

/** A player's command, and the people it is for. Who receives it adds the people, never the sender. */
export type GivenCommand = PlayerCommand & { civ: number };

/** Everything that can change the world from outside. */
export type Command = GivenCommand | DummyCommand;
