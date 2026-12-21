import type { FocusArea, LifeArea, OrderKind } from '@alive/sim';
import type { Advisor, Decision } from './session-view.ts';

/**
 * The words and numbers of mockup 0.1's Stone era camp, for the sample game. The real
 * simulation replaces them; nothing here is a game rule.
 */
interface SampleOrder {
  advisor: Advisor;
  days: number;
  title: string;
  /** Each step, and the share of the order that is done when it begins. */
  steps: [from: number, text: string][];
  costs: string;
  brings: string;
  why: string;
  onceOnly?: boolean;
  ended: string;
  cancelled: string;
}

export const FOOD_GATHERED = 54;

export const SAMPLE_ORDERS: Readonly<Record<OrderKind, SampleOrder>> = {
  gatherFood: {
    advisor: 'Steward',
    days: 15,
    title: 'Gather food for winter',
    steps: [
      [0, 'Picking berries by the camp'],
      [1 / 3, 'Searching further out'],
      [2 / 3, 'Filling the baskets'],
    ],
    costs: 'Most of your workers',
    brings: `${FOOD_GATHERED} food`,
    why: 'Winter comes every year, and we have only a few baskets.',
    ended: `The baskets are full: ${FOOD_GATHERED} more food for the winter.`,
    cancelled: 'Everyone is back at their usual work.',
  },
  buildHuts: {
    advisor: 'Steward',
    days: 18,
    title: 'Build two huts',
    steps: [
      [0, 'Cutting 20 wood'],
      [1 / 3, 'Raising the first hut'],
      [2 / 3, 'Raising the second hut'],
    ],
    costs: 'Up to 4 workers, and 20 wood they cut',
    brings: 'Homes for 10 people',
    why: 'We are still sleeping in tents.',
    onceOnly: true,
    ended: 'Both huts are up. All ten of us sleep under a roof tonight.',
    cancelled: 'The builders have put down their tools.',
  },
  scoutEast: {
    advisor: 'Pathfinder',
    days: 18,
    title: 'Follow the smoke in the east',
    steps: [
      [0, 'Scouts walking east'],
      [8 / 18, 'Scouts meeting the strangers'],
      [10 / 18, 'Scouts coming home'],
    ],
    costs: '2 workers away from camp',
    brings: 'The land to the east, and who lives there',
    why: 'Someone lit those fires. We should know who.',
    onceOnly: true,
    ended: 'Our scouts are home. The strangers call themselves the Korran, and they were friendly.',
    cancelled: 'Our scouts have turned back.',
  },
};

/** When one of these is High, following the smoke is the first suggestion. */
export const OUTWARD: readonly FocusArea[] = ['exploration', 'diplomacy', 'trade', 'expansion'];

export const LIFE_ADVISORS: Readonly<Record<LifeArea, Advisor>> = {
  work: 'Steward',
  food: 'Steward',
  land: 'Steward',
  learning: 'Scholar',
  newcomers: 'Envoy',
  neighbours: 'Envoy',
};

export interface SampleDecision extends Omit<Decision, 'id'> {
  options: (Decision['options'][number] & { answer: [advisor: Advisor, text: string] })[];
}

/** The mockup's Newcomers card, about a camp instead of a town. */
export const newcomers = (civ: string): SampleDecision => ({
  kind: 'Newcomers',
  title: `The Reed People ask to join ${civ}`,
  text: 'Twenty people from the wetlands want to settle with us.',
  options: [
    {
      title: `Welcome them to ${civ}`,
      effect: '+20 people; more food needed',
      suggestedBy: 'Steward',
      answer: ['Steward', `Twenty newcomers are on their way to ${civ}. We will need more food.`],
    },
    {
      title: 'Ask them to stay as partners',
      effect: 'They keep their land; trade route opens',
      answer: ['Envoy', 'The Reed People remain neighbours and will trade reeds and fish.'],
    },
  ],
});
