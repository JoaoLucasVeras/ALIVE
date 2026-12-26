/** The four ways to win (docs/WINNING_DESIGN.md). Nobody can win yet: only the choices are here. */
export const WAYS_TO_WIN = ['prosperity', 'knowledge', 'influence', 'conquest'] as const;
export type WayToWin = (typeof WAYS_TO_WIN)[number];

/** What a people must reach to win. Chosen before the game, and the same until its end. */
export interface Goals {
  /** Which ways are on. At least one always is. */
  on: Readonly<Record<WayToWin, boolean>>;
  /** Prosperity: this many people. */
  people: number;
  /** Knowledge: the great project of the era with this id. */
  era: string;
  /** Influence: this share of the council's votes, in percent. */
  votes: number;
  /** Whether rivals can win too. */
  rivalsWin: boolean;
}
/** The goals with a size of their own. Conquest is always every rival. */
export type GoalSize = 'people' | 'era' | 'votes';

export const GAME_LENGTHS = ['short', 'medium', 'long'] as const;
export type GameLength = (typeof GAME_LENGTHS)[number];

/** A length only sets how large the goals are. No game has a time limit. */
export const LENGTH_GOALS: Readonly<Record<GameLength, Pick<Goals, GoalSize>>> = {
  short: { people: 600, era: 'iron', votes: 50 },
  medium: { people: 1500, era: 'medieval', votes: 60 },
  long: { people: 4000, era: 'modern', votes: 66 },
};

/** The sizes each goal can be set to, from small to large. */
export const GOAL_SIZES: { readonly [Size in GoalSize]: readonly Goals[Size][] } = {
  people: [300, 600, 1000, 1500, 2000, 3000, 4000, 6000, 8000, 10000],
  era: ['bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern'],
  votes: [50, 55, 60, 66, 75],
};

/** The goals of a quick start: every way is on, at the medium length, for rivals too. */
export const USUAL_GOALS: Goals = {
  on: { prosperity: true, knowledge: true, influence: true, conquest: true },
  ...LENGTH_GOALS.medium,
  rivalsWin: true,
};

/** The length these goals belong to, or undefined when the player set numbers of their own. */
export function lengthOf(goals: Goals): GameLength | undefined {
  return GAME_LENGTHS.find((length) => {
    const { people, era, votes } = LENGTH_GOALS[length];
    return goals.people === people && goals.era === era && goals.votes === votes;
  });
}

/** Turns a way to win on or off. The last one stays on: then the same goals come back. */
export function turnWay(goals: Goals, way: WayToWin): Goals {
  const on = { ...goals.on, [way]: !goals.on[way] };
  return WAYS_TO_WIN.some((other) => on[other]) ? { ...goals, on } : goals;
}

/** Makes a goal one size smaller or larger. At the end of its sizes the same goals come back. */
export function resizeGoal(goals: Goals, goal: GoalSize, by: 1 | -1): Goals {
  const sizes: readonly (string | number)[] = GOAL_SIZES[goal];
  const next = sizes[sizes.indexOf(goals[goal]) + by];
  return next === undefined ? goals : { ...goals, [goal]: next };
}
