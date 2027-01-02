import type { GameData } from '@alive/data';
import type { Fx } from '../fx.ts';
import { add, div, fx, mul, sub } from '../fx.ts';
import type { Guidance, LifeArea, LifeChoice } from '../guidance.ts';
import { LIFE_AREAS } from '../guidance.ts';

/** How far people have come in one area of daily life. */
export interface Habit {
  /** Where they are between the three choices, from 0 to 2. */
  now: Fx;
  /** The choice they are going to. */
  toward: LifeChoice;
  /** Days until they live that way. */
  days: number;
}
export type Habits = Record<LifeArea, Habit>;

type WayOfLife = Guidance['wayOfLife'];

/** People who have lived this way for long. The choices of the opening count from the first day. */
export function habitsOf(way: WayOfLife): Habits {
  const entries = LIFE_AREAS.map((area) => [
    area,
    { now: fx(way[area]), toward: way[area], days: 0 } satisfies Habit,
  ]);
  return Object.fromEntries(entries) as Habits;
}

/** One day goes by. A new choice takes a season to settle in, a little every day. */
export function settleIn(
  habits: Habits,
  way: WayOfLife,
  { defaults }: { defaults: Pick<GameData['defaults'], 'time'> },
): void {
  for (const area of LIFE_AREAS) {
    const habit = habits[area];
    if (habit.toward !== way[area]) {
      habit.toward = way[area];
      habit.days = defaults.time.daysPerSeason;
    }
    if (habit.days === 0) continue;
    const left = sub(fx(habit.toward), habit.now);
    habit.now = add(habit.now, div(left, fx(habit.days)));
    habit.days -= 1;
  }
}

/** A number between those of the three choices, for people on their way from one to another. */
function between([first, middle, last]: readonly [Fx, Fx, Fx], at: Fx): Fx {
  const [from, to, part] = at <= fx(1) ? [first, middle, at] : [middle, last, sub(at, fx(1))];
  return add(from, mul(sub(to, from), part));
}

/** Days of food that people want in store, for each choice. */
const FOOD_DAYS = [fx(15), fx(8), fx(4)] as const;

export const USUAL_FOOD_DAYS = FOOD_DAYS[1];

export const foodDaysOf = ({ food }: Habits): Fx => between(FOOD_DAYS, food.now);

/** The part of the left-over workers who gather food. The others build and craft. */
export const gatherersOf = ({ work }: Habits): Fx => between([fx(1), fx(0.5), fx(0)], work.now);

/** What the three choices of Learning do. Times 1 is the usual pace. */
export const LEARNING: { research: [Fx, Fx, Fx]; work: [Fx, Fx, Fx] } = {
  research: [fx(0.75), fx(1), fx(1.5)],
  work: [fx(1), fx(1.1), fx(0.9)],
};

/** How fast people find out new things, and how fast they work, times the usual. */
export const learningOf = ({ learning }: Habits): { research: Fx; work: Fx } => ({
  research: between(LEARNING.research, learning.now),
  work: between(LEARNING.work, learning.now),
});

/** Where elders teach the young, ideas are kept while people look for the goods to try them out. */
export const keepsIdeas = ({ learning }: Habits): boolean => learning.now < fx(0.5);

/**
 * How much wood may be cut in a day when so much grows back: no more than that, up to twice as much,
 * or without a limit, which is null.
 */
export function woodLimit({ land }: Habits, growsBack: Fx): Fx | null {
  if (land.now <= fx(1)) return mul(growsBack, add(fx(1), land.now));
  const left = sub(fx(2), land.now);
  return left > 0 ? div(mul(growsBack, fx(2)), left) : null;
}
