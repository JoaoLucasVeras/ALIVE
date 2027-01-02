import type { FocusArea, FocusLevel, LifeArea } from '@alive/sim';

type Words = readonly [first: string, middle: string, last: string];

/** What each choice makes people do, as the simulation has it (docs/AI_DESIGN.md, section 6). */
export const DOES: Partial<Readonly<Record<LifeArea, Words>>> = {
  work: [
    'Whoever has no pressing work will gather food.',
    'Whoever has no pressing work will split up: half gather food, half build, craft and fetch wood and stone.',
    'Whoever has no pressing work will build, craft and fetch wood and stone.',
  ],
  food: [
    'Your people will try to keep food for 15 days.',
    'Your people will try to keep food for 8 days.',
    'Your people will try to keep food for 4 days.',
  ],
  land: [
    'Your people will cut no more wood than grows back.',
    'Your people will cut at most twice the wood that grows back.',
    'Your people will cut as much wood as they want.',
  ],
  learning: [
    'Your people will learn a quarter slower, but keep thinking while they look for what they need.',
    'Your people will work a tenth faster and learn at the usual pace.',
    'Your people will learn half as fast again, and work a tenth slower.',
  ],
};

/** What each level of a priority makes people do. */
export const FOCUS_DOES: Partial<
  Readonly<Record<FocusArea, Readonly<Record<FocusLevel, string>>>>
> = {
  expansion: {
    low: 'Your people found a new camp only when their village has no room left, and lay roads when little else is to be done.',
    normal:
      'Your people found a new camp only when their village has no room left, and no more than they hold well.',
    high: 'Ten of your people leave to found a new camp once a year, as soon as sixty live in a village. Roads to new camps come early.',
  },
  exploration: {
    low: 'Your people send out no scouts. One who is on the way still comes home.',
    normal: 'Your people send out a scout once a year, when nothing is in danger at home.',
    high: 'Your people send out a scout twice a year, when nothing is in danger at home.',
  },
  technology: {
    low: 'Your people get what the next technology needs when little else is to be done.',
    normal: 'Your people get what the next technology needs after homes and tools.',
    high: 'Your people get what the next technology needs before most other work, and a village turns to learning.',
  },
};

/** Said after it. The rule for wood is there, but a small people does not reach it. */
export const ALSO: Partial<Readonly<Record<LifeArea, string>>> = {
  land: 'They need little wood now, so you may not see a change yet.',
};
