import type { FocusArea, FocusLevel } from '@alive/sim';
import type { Advisor } from '../session/session-view.ts';

interface GoalWords {
  /** What the area covers, beside its name. */
  covers: string;
  advisor: Advisor;
  /** What that advisor says to each level. */
  says: Readonly<Record<FocusLevel, string>>;
}

/** The words of the last screen before the game, copied from mockup 0.1. */
export const GOAL_WORDS: Readonly<Record<FocusArea, GoalWords>> = {
  expansion: {
    covers: 'New settlements and more land',
    advisor: 'Pathfinder',
    says: {
      low: 'We stay close to this camp.',
      normal: 'We settle new land when we are ready.',
      high: 'I will look for our next home first.',
    },
  },
  exploration: {
    covers: 'What lies beyond the fog',
    advisor: 'Pathfinder',
    says: {
      low: 'Our scouts stay near home.',
      normal: 'I will send scouts now and then.',
      high: 'Our scouts leave at first light.',
    },
  },
  trade: {
    covers: 'Swapping goods with others',
    advisor: 'Envoy',
    says: {
      low: 'We keep what we make.',
      normal: 'We trade when it helps us.',
      high: 'I will look for people to trade with.',
    },
  },
  diplomacy: {
    covers: 'Trust and agreements',
    advisor: 'Envoy',
    says: {
      low: 'We leave the strangers alone.',
      normal: 'We greet the people we meet.',
      high: 'I will visit the strangers in the east.',
    },
  },
  technology: {
    covers: 'New tools and ideas',
    advisor: 'Scholar',
    says: {
      low: 'New ideas can wait.',
      normal: 'We learn as we go.',
      high: 'More of us will work on new ideas.',
    },
  },
  culture: {
    covers: 'Stories, festivals and influence',
    advisor: 'Envoy',
    says: {
      low: 'Festivals can wait.',
      normal: 'We keep our stories alive.',
      high: 'Others will come to know our songs.',
    },
  },
};
