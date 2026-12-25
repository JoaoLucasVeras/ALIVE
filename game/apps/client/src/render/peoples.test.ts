import { describe, expect, it } from 'vitest';
import type { ThemeName } from '../theme.ts';
import { THEMES } from '../theme.ts';
import { MARKS, peopleColour, peopleColours, peopleMark } from './peoples.ts';

type Rows = readonly (readonly [number, number, number])[];
/** What is left of red, green and blue light for each kind of eye (Machado and others, 2009). */
const EYES: Readonly<Record<string, Rows>> = {
  usual: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  'red-blind': [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  'green-blind': [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  'blue-blind': [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

const times = (rows: Rows, light: readonly number[]): number[] =>
  rows.map((row) => row.reduce((sum, part, i) => sum + part * (light[i] ?? 0), 0));

/** A colour in the OKLab space, where equal steps look equally large. */
function seen(colour: string, eyes: Rows): number[] {
  const light = [1, 3, 5].map((at) => {
    const value = parseInt(colour.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const left = times(eyes, light).map((value) => Math.min(1, Math.max(0, value)));
  const cones = times(
    [
      [0.4122214708, 0.5363325363, 0.0514459929],
      [0.2119034982, 0.6806995451, 0.1073969566],
      [0.0883024619, 0.2817188376, 0.6299787005],
    ],
    left,
  ).map(Math.cbrt);
  return times(
    [
      [0.2104542553, 0.793617785, -0.0040720468],
      [1.9779984951, -2.428592205, 0.4505937099],
      [0.0259040371, 0.7827717662, -0.808675766],
    ],
    cones,
  );
}

const apart = (a: string, b: string, eyes: Rows): number => {
  const other = seen(b, eyes);
  return 100 * Math.hypot(...seen(a, eyes).map((value, i) => value - (other[i] ?? 0)));
};

describe('the colours of the peoples', () => {
  // The two closest that mockup 0.2 had were 2.5 apart to a colour-blind eye.
  for (const [name, eyes] of Object.entries(EYES)) {
    it.each(['light', 'dark'] satisfies ThemeName[])(
      `are far apart to ${name} eyes, %s`,
      (theme) => {
        const colours = peopleColours(THEMES[theme]);
        const close = colours.flatMap((a, i) =>
          colours.slice(i + 1).filter((b) => apart(a, b, eyes) < 8),
        );
        expect(close).toEqual([]);
      },
    );
  }

  it('come with a mark, and no two of the 16 peoples of a huge world have both the same', () => {
    const looks = Array.from({ length: 16 }, (_, civ) =>
      [peopleColour(THEMES.light, civ), peopleMark(civ)].join(),
    );
    expect(new Set(looks).size).toBe(16);
    expect(new Set([0, 1, 2, 3, 4, 5, 6].map(peopleMark)).size).toBe(7);
    expect(MARKS).toContain(peopleMark(15));
  });
});
