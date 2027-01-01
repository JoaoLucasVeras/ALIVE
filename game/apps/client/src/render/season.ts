/** Spring, summer, autumn and winter, as numbers from 0. */
export type SeasonNumber = 0 | 1 | 2 | 3;
export const SPRING = 0;
export const SUMMER = 1;
export const WINTER = 3;

/** How the land looks: on the way from one season to another, where `along` goes from 0 to 1. */
export interface SeasonMoment {
  from: SeasonNumber;
  to: SeasonNumber;
  along: number;
}

/** The look of everything that has no calendar: the opening, the samples and the small map. */
export const ALWAYS_SUMMER: SeasonMoment = { from: SUMMER, to: SUMMER, along: 1 };

const DAYS_PER_SEASON = 15;
/** The land changes over the first days of a season. */
const DAYS_OF_CHANGE = 5;
/** So many steps are too small to see, and the land is not coloured anew for every picture. */
const STEPS = 40;

/** On the way from one season to another, in steps. */
export const onTheWay = (from: SeasonNumber, to: SeasonNumber, along: number): SeasonMoment => ({
  from,
  to,
  along: Math.round(Math.min(1, along) * STEPS) / STEPS,
});

/** How the land looks after this many days, whole or not. The first spring is there from the start. */
export function seasonAt(days: number): SeasonMoment {
  const season = Math.floor(days / DAYS_PER_SEASON);
  const to = (season % 4) as SeasonNumber;
  if (season < 1) return { from: to, to, along: 1 };
  const since = days - season * DAYS_PER_SEASON;
  return onTheWay(((season + 3) % 4) as SeasonNumber, to, since / DAYS_OF_CHANGE);
}

export const nextSeason = ({ to }: SeasonMoment): SeasonNumber => ((to + 1) % 4) as SeasonNumber;

export const sameMoment = (a: SeasonMoment, b: SeasonMoment): boolean =>
  a.to === b.to && a.along === b.along && (a.from === b.from || a.along === 1);

/** Between two numbers that belong to the two seasons of a moment. */
export const between = (
  values: readonly [number, number, number, number],
  { from, to, along }: SeasonMoment,
): number => values[from] + (values[to] - values[from]) * along;
