import type { LandShape, MapSize } from '@alive/mapgen';
import type { GameLength, Goals, GoalSize, WayToWin } from '@alive/sim';
import type { Mood } from '../session/new-game.ts';
import { DESIGN } from '../session/design-data.ts';

/** What the two screens before a game say, copied from mockup 0.5. */

type Choice = readonly [name: string, gives: string, costs: string];

export const SIZE_WORDS: Readonly<Record<MapSize, Choice>> = {
  small: ['Small', 'Rivals are close from the start', 'Little room to grow'],
  medium: ['Medium', 'Room to grow before you meet', 'Some land is worth fighting over'],
  large: ['Large', 'Room for several great peoples', 'Longer journeys'],
  huge: ['Huge', 'The most peoples and the most to find', 'Needs a fast computer'],
};

export const SHAPE_WORDS: Readonly<Record<LandShape, Choice>> = {
  continent: ['One continent', 'Everybody can be reached on foot', 'Borders fill up sooner'],
  continents: ['Several continents', 'Time to grow on your own', 'Others are reached only by sea'],
  islands: ['Islands', 'Fish, and trade by sea from the start', 'Little land for each people'],
};

export const MOOD_WORDS: Readonly<Record<Mood, Choice>> = {
  calm: ['Calm', 'They never attack you', 'They still race you to the goals'],
  normal: ['Normal', 'They attack only with a good reason', 'Trust and borders need care'],
  fierce: ['Fierce', 'Danger keeps every year alive', 'They attack whenever they may win'],
};

export const LENGTH_WORDS: Readonly<Record<GameLength, readonly [name: string, says: string]>> = {
  short: ['Short', 'Smaller goals, up to the Iron era'],
  medium: ['Medium', 'Goals up to the Medieval era'],
  long: ['Long', 'The largest goals, up to the Modern era'],
};

/** The great project of each era. */
const PROJECTS: Readonly<Record<string, string>> = {
  bronze: 'House of Tablets',
  iron: 'Great Academy',
  medieval: 'Great Library',
  renaissance: 'Great Observatory',
  industrial: 'Great Exhibition',
  modern: 'World knowledge project',
};

const eraName = (id: string): string => DESIGN.eras.find((era) => era.id === id)?.name ?? id;

export const withCommas = (number: number): string => number.toLocaleString('en-US');

interface WayWords {
  name: string;
  says: (goals: Goals) => string;
  /** The goal that can be made smaller or larger, how it reads, and what a screen reader calls it. */
  size?: { goal: GoalSize; shown: (goals: Goals) => string; label: string };
}

export const WAY_WORDS: Readonly<Record<WayToWin, WayWords>> = {
  prosperity: {
    name: 'Prosperity',
    says: ({ people }) => `${withCommas(people)} people, all eating well, for a year`,
    size: { goal: 'people', shown: ({ people }) => withCommas(people), label: 'people' },
  },
  knowledge: {
    name: 'Knowledge',
    says: ({ era }) => `Finish the ${PROJECTS[era] ?? 'great project'}`,
    size: { goal: 'era', shown: ({ era }) => eraName(era), label: 'era' },
  },
  influence: {
    name: 'Influence',
    says: ({ votes }) => `Win ${votes}% of the council’s votes`,
    size: { goal: 'votes', shown: ({ votes }) => `${votes}%`, label: 'share of the votes' },
  },
  conquest: {
    name: 'Conquest',
    says: () => 'Every rival is gone or loyal to you, for a year',
  },
};
