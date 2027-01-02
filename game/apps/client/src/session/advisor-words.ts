import type { LifeArea, LifeChoice, Reason, Settlement } from '@alive/sim';
import { workersOf } from '@alive/sim';
import { DESIGN } from './design-data.ts';
import { FOOD_IDS } from './supplies-left.ts';

const NUMBERS = 'no one two three four five six seven eight nine ten eleven twelve'.split(' ');
const ORDINALS = 'first second third fourth fifth sixth seventh eighth ninth tenth'.split(' ');
const NAMES = new Map(
  [...DESIGN.resources, ...DESIGN.goods, ...DESIGN.buildings].map(({ id, name }) => [
    id,
    name.toLowerCase().replaceAll("'", '’'),
  ]),
);

export const nameOf = (id: string): string => NAMES.get(id) ?? id;
export const listOf = (goods: readonly string[]): string => goods.map(nameOf).join(' and ');
export const withArticle = (name: string): string =>
  `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;
/** "third", and from eleven on "11th", "21st", "42nd". */
export function ordinal(n: number): string {
  const last = Math.trunc((n % 100) / 10) === 1 ? 0 : n % 10;
  return ORDINALS[n - 1] ?? `${n}${['th', 'st', 'nd', 'rd'][last] ?? 'th'}`;
}
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
export const days = (n: number): string => (n === 1 ? '1 day' : `${n} days`);

/** "less than a day", "1 more day", "4 more days". */
export function moreDays(left: number): string {
  const whole = Math.floor(left);
  if (whole === 0) return 'less than a day';
  return whole === 1 ? '1 more day' : `${whole} more days`;
}

/** Who does something, as a sentence goes on: "two of us are", "everybody who can work is". */
export function whoDo(home: Settlement, workers: number): string {
  if (workers === workersOf(home, DESIGN)) return 'everybody who can work is';
  return workers === 1 ? 'one of us is' : `${NUMBERS[workers] ?? workers} of us are`;
}

/** What the people who get food do, and how many they are. */
export function foodWork({ jobs }: Settlement): { workers: number; doing: string } {
  const getting = jobs.filter((job) => job.kind === 'gather' && FOOD_IDS.has(job.resource));
  const workers = getting.reduce((sum, job) => sum + job.workers, 0);
  const hunt = getting.every((job) => job.kind === 'gather' && job.resource === 'game');
  return { workers, doing: hunt ? 'out hunting' : 'gathering food' };
}

/** Of the materials that something waits for, those that people fetch today. */
export function fetched({ jobs }: Settlement, { waitsFor }: Reason): string {
  const out = waitsFor.filter((good) =>
    jobs.some((job) => job.kind === 'gather' && job.resource === good && job.workers > 0),
  );
  return out.map(nameOf).join(' and ');
}

/** What a new choice in the way of life makes people do, as the simulation has it. */
export const NEW_WAYS: Partial<Record<LifeArea, Readonly<Record<LifeChoice, string>>>> = {
  work: {
    0: 'whoever has no pressing work gathers food',
    1: 'whoever has no pressing work splits up between food and building',
    2: 'whoever has no pressing work builds, crafts and fetches wood and stone',
  },
  food: {
    0: 'we try to keep food for 15 days',
    1: 'we try to keep food for 8 days',
    2: 'we try to keep food for 4 days',
  },
  land: {
    0: 'we cut no more wood than grows back',
    1: 'we cut at most twice the wood that grows back',
    2: 'we cut as much wood as we want',
  },
  learning: {
    0: 'we learn more slowly, but go on thinking while we look for what we need',
    1: 'we work a little faster, and learn at the usual pace',
    2: 'we learn faster, and get a little less work done',
  },
};
