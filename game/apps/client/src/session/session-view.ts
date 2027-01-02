import type {
  FocusArea,
  Fx,
  Guidance,
  LearningOutlook,
  LifeArea,
  OrderKind,
  PlayerCommand,
  Speed,
} from '@alive/sim';

/**
 * The only way the interface reads the game and changes it. The real world stands behind it
 * (`LiveSession`), or the sample game (`MockSession`), without the panels noticing.
 */
export interface SessionView<State = GameState> {
  /** Calls back after every change. Returns a function that stops listening. */
  subscribe(listener: () => void): () => void;
  /** The same object until something changes. */
  getState(): State;
  /** What the player's people knows of a region. Undefined where there is none to tell about. */
  region(id: number): RegionState | undefined;
  /** A command that breaks a rule is ignored. `checkCommand` says beforehand if it would. */
  send(command: PlayerCommand): void;
}

export type Advisor = 'Steward' | 'Pathfinder' | 'Scholar' | 'Envoy';
export type Season = 'Spring' | 'Summer' | 'Autumn' | 'Winter';

export interface GameState {
  civ: string;
  era: string;
  date: { year: number; season: Season; day: number };
  /** The speed that is set. A decision holds the game still whatever the speed. */
  speed: Speed;
  /** The people's own, oldest first. Empty for a people without a home. */
  settlements: readonly SettlementState[];
  /** How many more people are on the way to a new home. Left out when nobody is. */
  walking?: number;
  /** What the whole people has, in the order to show it. Left out while the world keeps no stores. */
  stores?: readonly StoreState[];
  /** Left out while nothing is being learned. */
  research?: ResearchState;
  /** What the technology tree shows. Left out for a people without a home, and in the sample game. */
  learning?: LearningState;
  guidance: Guidance;
  /** What of the guidance people act on already. The rest can be set, and counts later. */
  followed: { focus: readonly FocusArea[]; life: readonly LifeArea[] };
  /** How far changes in the way of life are. An area that is not changing is left out. */
  wayChanges: Partial<Record<LifeArea, WayChange>>;
  orders: RunningOrder[];
  /** Every order the player could give, best suggestion first. */
  offers: OrderOffer[];
  ordersFinished: number;
  /** What the advisors said, newest first. */
  messages: readonly Message[];
  advisors: Readonly<Record<Advisor, AdvisorStatus>>;
  decision?: Decision;
  /** Why the game cannot go on, after a fault in it. */
  stopped?: string;
}

/** How much the people has of one thing. */
export interface StoreState {
  /** From the design data, or a group of them such as `food` or `tools`. */
  id: string;
  name: string;
  amount: number;
  /** Whole days until none is left, if it goes on as now. Left out when it does not go down. */
  daysLeft?: number;
  /** For food: how many of the three food groups people eat. */
  foodGroups?: number;
  /** What an order has just added. Shown for a few seconds. */
  gained?: number;
}

/** A new choice in the way of life, on its way to becoming a habit. */
export interface WayChange {
  /** People have not heard it yet, are getting used to it, or have just got used to it. */
  now: 'waits' | 'settling' | 'settled';
  daysLeft: number;
  /** How many days it takes in all. */
  of: number;
}

export interface ResearchState {
  technology: string;
  /** From 0 to 100, rounded down. */
  percent: number;
}

/** What a people knows, and everything that decides what it learns from here on. */
export interface LearningState extends LearningOutlook {
  /** Ids of the technologies. */
  known: readonly string[];
  technology: string | null;
  next: string | null;
  /** How much of `technology` is done. */
  done: Fx;
  /** Goods for the next one that are missing, or that other work needs first. */
  waitsFor: readonly string[];
  people: number;
}

/** One home. A part that is left out is not in the world yet, so its place stays empty. */
export interface SettlementState {
  id: number;
  name: string;
  tier: string;
  /** Shown beside the tier, such as "first home". */
  title?: string;
  people: number;
  /** Ids of the regions it covers. The first is its centre. */
  regions: readonly number[];
  next?: NextTier;
  /** Left out in the sample game. */
  land?: LandState;
  /** What it is good at. Empty for a camp. */
  roles: RoleState[];
  /** That it is giving up a role for another, in words. */
  roleChange?: string;
  /** Left out for a place that has no store to eat from yet. */
  food?: FoodState;
  homes: { room: number; words: string; full: boolean };
  /** What is going up or wanted, the most important first. */
  sites: SiteState[];
  /** How far each of the two huts is, from 0 to 1. */
  huts: [first: number, second: number];
  /** The kinds of work somebody does. `parts` says what they gather or make, such as "Berries 3". */
  work: { kind: string; people: number; parts: string[] }[];
  /** Who does not work, in words. */
  others?: string;
  /** What is in store, by group. A group with nothing in it is left out, and so is a good. */
  stores: StoreGroup[];
  /** The places that share the store by road. */
  sharedWith: string[];
  neighbours: string[];
}

export interface LandState {
  /** How many people its regions have room for. */
  room: number;
  words: string;
  /** More people than room, and nowhere to go. */
  crowded: boolean;
  /** How far the next region is, from 0 to 1. Left out while none is on its way. */
  spreading?: number;
}

export interface NextTier {
  tier: string;
  /** How many people it takes. */
  people: number;
  /** What else it takes. */
  needs: { what: string; done: boolean }[];
}

export interface RoleState {
  name: string;
  /** What it gives, and why the place has it. */
  words: string;
}

export interface FoodState {
  /** How long the store lasts, in days. */
  days: number;
  groups: { name: string; eaten: boolean }[];
  /** What the food does to the people, in words. Left out before the first meal. */
  words?: string;
  /** Whether people went without enough today. */
  hungry: boolean;
}

export interface SiteState {
  name: string;
  /** From 0 to 1. */
  done: number;
  /** What it cannot begin without, in words, such as "wood". */
  waitsFor?: string;
}

export interface StoreGroup {
  name: string;
  /** How much fits of each good. Left out where nothing limits it. */
  room?: number;
  goods: { id: string; name: string; amount: number; full: boolean; gained?: number }[];
}

/** A people that holds or claims land. */
export interface Holder {
  civ: number;
  name: string;
  /** Whether it is the player's own. */
  you: boolean;
}

/** One region, as far as the player's people knows it. */
export interface RegionState {
  id: number;
  /** In sight now, only remembered, or never seen. */
  known: 'now' | 'before' | 'never';
  /** The main ground first. The percentages add up to 100. */
  ground: { name: string; percent: number }[];
  climate?: string;
  /** Water it lies at. */
  beside: string[];
  /** A rare place, such as a sacred grove. */
  site?: string;
  /** What is left is there only for what can run out, in land that is in sight now. */
  resources: { name: string; left?: number; size?: number }[];
  /** Null for nobody. Left out where it is not known. */
  owner?: Holder | null;
  /**
   * Left out where it is not known. `percent` is how far a claim is: at 100 the land is theirs, unless
   * others claim it too. That of whoever holds it is left out when nobody else has one.
   */
  claims?: { by: Holder; percent: number }[];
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
  level: 'note' | 'warning' | 'urgent';
  text: string;
  /** The day it is from, such as "Autumn 3". */
  when: string;
  /** Where a click leads. Left out for news about no place. */
  place?: { name: string; settlement: number; region: number };
  /** The danger that an urgent message told of is past. */
  over?: boolean;
}

/** What an advisor looks after, in one line. */
export interface AdvisorStatus {
  text: string;
  /** Its part of the game is not built yet. */
  waits?: boolean;
}

export interface Decision {
  id: number;
  kind: string;
  title: string;
  text: string;
  options: { title: string; effect: string; suggestedBy?: Advisor }[];
}
