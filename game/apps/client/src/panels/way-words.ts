import type { LifeArea } from '@alive/sim';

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
};

/** Said after it. The rule for wood is there, but a small people does not reach it. */
export const ALSO: Partial<Readonly<Record<LifeArea, string>>> = {
  land: 'They need little wood now, so you may not see a change yet.',
};
