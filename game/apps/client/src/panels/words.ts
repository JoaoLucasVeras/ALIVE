import type { FocusArea, FocusLevel, LifeArea } from '@alive/sim';

/** The names and descriptions the player reads, copied from mockup 0.1. */
export const FOCUS_NAMES: Readonly<Record<FocusArea, string>> = {
  expansion: 'Expansion',
  exploration: 'Exploration',
  trade: 'Trade',
  diplomacy: 'Diplomacy',
  technology: 'Technology',
  culture: 'Culture',
};
export const LEVEL_NAMES: Readonly<Record<FocusLevel, string>> = {
  low: 'Low',
  normal: 'Normal',
  high: 'High',
};

type Choice = readonly [name: string, gives: string, costs: string];

/** What each choice gives and costs is still a proposal. */
export const LIFE: Readonly<
  Record<LifeArea, { name: string; choices: readonly [Choice, Choice, Choice] }>
> = {
  work: {
    name: 'Daily work',
    choices: [
      ['Mostly gather food', 'More food in store', 'Huts and tools come slowly'],
      ['Balanced', 'Steady food and building', 'Neither comes quickly'],
      ['Mostly build and craft', 'Huts and tools come sooner', 'Less food in store'],
    ],
  },
  food: {
    name: 'Food',
    choices: [
      ['Save for winter', 'Stores last through winter', 'Your people grow slowly'],
      ['Eat as needed', 'Steady growth', 'Little spare for a bad year'],
      ['Full meals always', 'Your people grow fast', 'A bad harvest hits hard'],
    ],
  },
  land: {
    name: 'Land',
    choices: [
      ['Let forests regrow', 'Wood and game never run out', 'Less of both now'],
      ['Use what we need', 'Enough for now', 'Forests shrink slowly'],
      ['Take all we can', 'Plenty of wood now', 'Forests shrink fast'],
    ],
  },
  learning: {
    name: 'Learning',
    choices: [
      ['Elders teach the young', 'Nothing learned is lost', 'New ideas come slowly'],
      ['Learn by doing', 'People get better at their work', 'Few new ideas'],
      ['Everyone tries new ideas', 'New ideas come fast', 'Less work gets done'],
    ],
  },
  newcomers: {
    name: 'Newcomers',
    choices: [
      ['Welcome all', 'New people arrive often', 'More mouths to feed'],
      ['Only those with skills', 'Newcomers bring useful skills', 'Few arrive'],
      ['Keep to ourselves', 'No extra mouths to feed', 'You grow only by births'],
    ],
  },
  neighbours: {
    name: 'Neighbours',
    choices: [
      ['Share what we know', 'They trust you sooner', 'They catch up with you'],
      ['Trade for it', 'You get something back', 'Deals take time'],
      ['Keep it secret', 'You stay ahead for longer', 'They stay wary of you'],
    ],
  },
};
