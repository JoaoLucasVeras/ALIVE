import type { Theme } from '../theme.ts';

/** The small shapes along the inside of a border. A people can be told by its shape alone. */
export const MARKS = [
  'dot',
  'triangle',
  'square',
  'bar',
  'ring',
  'cross',
  'diamond',
  'chevron',
] as const;
export type Mark = (typeof MARKS)[number];

export const peopleColours = (theme: Theme): readonly string[] => [
  theme.accent,
  theme.rival,
  theme.rival2,
  theme.rival3,
  theme.rival4,
  theme.rival5,
  theme.rival6,
];

export function peopleColour(theme: Theme, civ: number): string {
  const colours = peopleColours(theme);
  return colours[civ % colours.length] ?? theme.accent;
}

/**
 * A huge world has more peoples than there are colours that anyone can tell apart. Those after the
 * seventh share a colour with an earlier one, and never its mark as well.
 */
export function peopleMark(civ: number): Mark {
  const round = Math.floor(civ / 7);
  return MARKS[((civ % 7) + 3 * round) % MARKS.length] ?? 'dot';
}
