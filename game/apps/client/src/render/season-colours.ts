import type { Theme, ThemeName } from '../theme.ts';
import { THEMES } from '../theme.ts';
import type { Terrain } from './sample-map.ts';
import type { SeasonMoment, SeasonNumber } from './season.ts';

/** How warm a region is decides what the seasons do there. */
export type Climate = 'cold' | 'mild' | 'warm' | 'tropical';
export const CLIMATES: readonly Climate[] = ['cold', 'mild', 'warm', 'tropical'];

/** The colours of the ground. Three kinds have a second shade, in every third region. */
export const SHADES = [
  'plains',
  'plains2',
  'forest',
  'hills',
  'hills2',
  'mountain',
  'wetland',
  'desert',
  'desert2',
  'tundra',
  'tundra2',
  'water',
  'road',
] as const satisfies readonly (Terrain | keyof Theme)[];
export type Shade = (typeof SHADES)[number];

type Colours = Partial<Theme>;
type Year<T> = readonly [spring: T, summer: T, autumn: T, winter: T];

/** Mild land, as Lucas approved it on 2026-12-31. Summer is the theme itself. */
const MILD: Readonly<Record<ThemeName, Year<Colours>>> = {
  light: [
    {
      ...{ plains: '#c8e197', plains2: '#bad784', forest: '#92c36f' },
      ...{ hills: '#d8d195', hills2: '#c3ba78', wetland: '#b0d79f' },
    },
    {},
    {
      ...{ plains: '#e0d197', plains2: '#d5c384', forest: '#c4a968' },
      ...{ hills: '#dabb82', hills2: '#c4a268', wetland: '#c8c591' },
    },
    {
      ...{ plains: '#d3dde0', plains2: '#c7d3d8', forest: '#b4c4c6' },
      ...{ hills: '#d5dadb', hills2: '#b9c2c4', wetland: '#bccdd0' },
      ...{ mountain: '#b3b9be', tundra: '#d9e1e4', tundra2: '#cdd7db', road: '#c6bda9' },
    },
  ],
  dark: [
    {
      ...{ plains: '#5d7b40', plains2: '#537137', forest: '#497036' },
      ...{ hills: '#766d49', hills2: '#655d3b', wetland: '#4b6b44' },
    },
    {},
    {
      ...{ plains: '#786941', plains2: '#6c5d38', forest: '#6a5631' },
      ...{ hills: '#785f3e', hills2: '#684f32', wetland: '#605f40' },
    },
    {
      ...{ plains: '#78868d', plains2: '#6c7b83', forest: '#596a70' },
      ...{ hills: '#7c8589', hills2: '#687176', wetland: '#62747a' },
      ...{ mountain: '#6d737a', tundra: '#829097', tundra2: '#76858c', road: '#8c8370' },
    },
  ],
};

/** The plains of the other lands, approved with it. Their other grounds follow. */
const PLAINS: Readonly<
  Record<Exclude<Climate, 'mild'>, Readonly<Record<ThemeName, Year<string>>>>
> = {
  cold: {
    light: ['#c6d8b6', '#c9dba5', '#ccd1b4', '#dbe3e7'],
    dark: ['#64755d', '#5f7246', '#706f58', '#829097'],
  },
  warm: {
    light: ['#cbdd98', '#dfd89a', '#d8d596', '#c6dc9b'],
    dark: ['#5f743f', '#7a7042', '#70693f', '#5a7141'],
  },
  tropical: {
    light: ['#b9d98a', '#b6d685', '#b8d787', '#bada8c'],
    dark: ['#507039', '#4d6d36', '#4f6e38', '#52723b'],
  },
};
/** What the seasons never change, or only with snow. */
const STAYS: ReadonlySet<Shade> = new Set(['water', 'desert', 'desert2']);
const ONLY_SNOW: ReadonlySet<Shade> = new Set(['mountain', 'tundra', 'tundra2', 'road']);

export const themeName = (theme: Theme): ThemeName => (theme === THEMES.dark ? 'dark' : 'light');

const numbersOf = (hex: string): number[] =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const hexOf = (numbers: readonly number[]): string =>
  `#${numbers
    .map((value) => Math.min(255, Math.max(0, Math.round(value))))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`;

/** A colour on the way from one to another. */
export function mix(from: string, to: string, along: number): string {
  const ends = numbersOf(to);
  return hexOf(numbersOf(from).map((value, i) => value + ((ends[i] ?? value) - value) * along));
}

/** A kind of ground in one season. */
function shadeIn(shade: Shade, climate: Climate, season: SeasonNumber, name: ThemeName): string {
  const theme = THEMES[name];
  const mild = MILD[name][season][shade] ?? theme[shade];
  if (climate === 'mild' || STAYS.has(shade)) return mild;
  if (ONLY_SNOW.has(shade)) return climate === 'cold' ? mild : theme[shade];
  // As far from the plains as the same ground is in mild land.
  const plains = numbersOf(MILD[name][season].plains ?? theme.plains);
  const usual = climate === 'cold' ? plains : numbersOf(theme.plains);
  const ground = numbersOf(climate === 'cold' ? mild : theme[shade]);
  return hexOf(
    numbersOf(PLAINS[climate][name][season]).map(
      (value, i) => (value * (ground[i] ?? 0)) / (usual[i] ?? 1),
    ),
  );
}

/** A kind of ground at a moment of the year. */
export function shadeAt(
  shade: Shade,
  climate: Climate,
  { from, to, along }: SeasonMoment,
  name: ThemeName,
): string {
  const next = shadeIn(shade, climate, to, name);
  return along >= 1 ? next : mix(shadeIn(shade, climate, from, name), next, along);
}

/** The colours of a theme for what snow changes besides the ground. */
export const winterColours = (name: ThemeName): Colours => MILD[name][3];
