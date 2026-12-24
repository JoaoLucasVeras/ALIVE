import type { Guidance, OrderKind, PlayerCommand, Speed } from '@alive/sim';

/**
 * The only way the interface reads the game and changes it. The real world stands behind it
 * (`LiveSession`), or the sample game (`MockSession`), without the panels noticing.
 */
export interface SessionView<State = GameState> {
  /** Calls back after every change. Returns a function that stops listening. */
  subscribe(listener: () => void): () => void;
  /** The same object until something changes. */
  getState(): State;
  /** A command that breaks a rule is ignored. `checkCommand` says beforehand if it would. */
  send(command: PlayerCommand): void;
}

export type Advisor = 'Steward' | 'Pathfinder' | 'Scholar' | 'Envoy';
export type Season = 'Spring' | 'Summer' | 'Autumn' | 'Winter';
export type Good = 'food' | 'wood' | 'stone';

export interface GameState {
  civ: string;
  era: string;
  date: { year: number; season: Season; day: number };
  /** The speed that is set. A decision holds the game still whatever the speed. */
  speed: Speed;
  /** Left out for a people without a home. */
  settlement?: SettlementState;
  guidance: Guidance;
  orders: RunningOrder[];
  /** Every order the player could give, best suggestion first. */
  offers: OrderOffer[];
  ordersFinished: number;
  /** What the advisors said, newest first. */
  messages: Message[];
  decision?: Decision;
  /** Why the game cannot go on, after a fault in it. */
  stopped?: string;
}

/** One home. A part that is left out is not in the world yet, so its place stays empty. */
export interface SettlementState {
  name: string;
  tier: string;
  /** Shown beside the tier, such as "first home". */
  title: string;
  people: number;
  regions: number;
  next?: { tier: string; people: number; needs: string };
  homes?: string;
  /** How far each of the two huts is, from 0 to 1. */
  huts: [first: number, second: number];
  workers: { job: string; people: number }[];
  /** Who does not work, in words. */
  others?: string;
  stores?: Record<Good, number>;
  /** What an order has just added to a store. Shown for a few seconds. */
  gained: Partial<Record<Good, number>>;
  neighbours: string[];
}

export interface RunningOrder {
  id: number;
  order: OrderKind;
  title: string;
  advisor: Advisor;
  step: string;
  daysLeft: number;
  /** From 0 to 1. */
  progress: number;
  done: boolean;
}

export interface OrderOffer {
  order: OrderKind;
  title: string;
  why: string;
  costs: string;
  brings: string;
  days: number;
  advisor: Advisor;
  /** Why it cannot be given now, in words. */
  blocked?: string;
}

export interface Message {
  id: number;
  advisor: Advisor;
  text: string;
  warning?: boolean;
}

export interface Decision {
  id: number;
  kind: string;
  title: string;
  text: string;
  options: { title: string; effect: string; suggestedBy?: Advisor }[];
}
