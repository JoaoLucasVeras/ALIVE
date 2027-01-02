import type { ThemeName } from '../../theme.ts';
import type { Climate } from '../season-colours.ts';
import { mix, winterColours } from '../season-colours.ts';
import type { SeasonNumber } from '../season.ts';
import { SUMMER, WINTER } from '../season.ts';
import { BUILDINGS } from './buildings.ts';
import { drawDry, LEFT_EMPTY } from './left-empty.ts';
import { FROM_MOCKUP } from './mockup.ts';
import { NATURE } from './nature.ts';
import { Pen } from './pen.ts';
import type { Sprite } from './sprite.ts';
import { TOWNS } from './towns.ts';
import { WILD } from './wild.ts';
import { WORKSHOPS } from './workshops.ts';

/** The drawings that look different in some season. In summer they are as they always were. */
const CHANGING = {
  ...{ leafyA: WILD.leafyA, leafyB: WILD.leafyB, leafyC: WILD.leafyC },
  ...{ firA: WILD.firA, firB: WILD.firB, berryBush: WILD.berryBush },
  ...{ hillA: WILD.hillA, hillB: WILD.hillB, hillC: WILD.hillC },
  ...{ peakA: WILD.peakA, peakB: WILD.peakB, peakC: WILD.peakC },
  ...{ grass: FROM_MOCKUP.grass, reeds: NATURE.reeds, field: TOWNS.field },
  ...{ tent: FROM_MOCKUP.tent, hut: FROM_MOCKUP.hut, smallHouse: FROM_MOCKUP.smallHouse },
  ...LEFT_EMPTY,
  ...{ log: FROM_MOCKUP.log, stump: FROM_MOCKUP.stump },
  ...{ houseFrame: FROM_MOCKUP.houseFrame, housePosts: FROM_MOCKUP.housePosts },
  ...{ storehouse: BUILDINGS.storehouse, ...WORKSHOPS },
} satisfies Record<string, Sprite>;
export type ChangingName = keyof typeof CHANGING;
type WarmName = `warm:${ChangingName}`;

/** Grass that is dry: in autumn, and where summers are hot. */
const dryGrass = (pen: Pen, name: ThemeName): void =>
  pen.line(name === 'light' ? '#b9994f' : '#8f7a45', 1, -1.5, -4, 0, 0, 1.5, -4);

/** The same drawings for land without snow. There only the grass follows the year. */
export const IN_WARM_LAND = {
  ...(Object.fromEntries(
    Object.entries(CHANGING).map(([name, sprite]) => [`warm:${name}`, sprite]),
  ) as Record<WarmName, Sprite>),
  'tropical:grass': FROM_MOCKUP.grass,
} satisfies Record<string, Sprite>;

const isChanging = (name: string): name is ChangingName => name in CHANGING;

/** The drawing of a thing for the land it stands on. */
export function inClimate<Name extends string>(
  name: Name,
  climate: Climate = 'mild',
): Name | WarmName | 'tropical:grass' {
  if (climate === 'cold' || climate === 'mild' || !isChanging(name)) return name;
  return climate === 'tropical' && name === 'grass' ? 'tropical:grass' : `warm:${name}`;
}

/** Everything that has to be drawn for each season. */
export const SEASONAL: readonly (ChangingName | 'warm:grass')[] = [
  ...(Object.keys(CHANGING) as ChangingName[]),
  'warm:grass',
];
type SeasonalName = (typeof SEASONAL)[number];

type Leaves = readonly [tree: string, tree2: string];
type AutumnTree = 'leafyA' | 'leafyB' | 'leafyC' | 'berryBush';
const SPRING: Readonly<Record<ThemeName, Leaves>> = {
  light: ['#6a9f48', '#92c465'],
  dark: ['#3a6128', '#54803f'],
};
const AUTUMN: Readonly<Record<ThemeName, Readonly<Record<AutumnTree, Leaves>>>> = {
  light: {
    leafyA: ['#b0622d', '#d88c3f'],
    leafyB: ['#b08a2b', '#dab74e'],
    leafyC: ['#96482f', '#c16c45'],
    berryBush: ['#8c6a35', '#b28b48'],
  },
  dark: {
    leafyA: ['#74401f', '#9a602c'],
    leafyB: ['#75591d', '#9a7c34'],
    leafyC: ['#663022', '#8a4a31'],
    berryBush: ['#5d4523', '#7b5f33'],
  },
};
const BARK = { light: '#7d5b43', dark: '#4d392b' };
const EARTH = { light: '#a98458', dark: '#63503a' };
const SNOW = { light: '#f8fbfc', dark: '#ccd5da' };
const BLOSSOM = { light: '#fbeef0', dark: '#c9b6ba' };
const BERRY = '#b8433a';

/** How deep snow lies on each thing, in map units. */
const DEEP: Partial<Record<SeasonalName, number>> = {
  ...{
    tent: 6,
    hut: 8.5,
    hutLeft: 8.5,
    smallHouse: 3,
    storehouse: 4,
    knappersHut: 6,
    smokehouse: 6,
  },
  ...{ tannery: 6, weaverHut: 6.5, charcoalKiln: 5, log: 1.1, stump: 1.4 },
  ...{ houseFrame: 1, housePosts: 1, reeds: 1.2, weeds: 1, flowers: 1 },
  ...{ hillA: 4, hillB: 3.4, hillC: 4, peakA: 12, peakB: 11, peakC: 9 },
};
export const snowOn = (
  name: SeasonalName,
  season: SeasonNumber,
  theme: ThemeName,
): { deep: number; ink: string } | undefined => {
  const deep = season === WINTER ? DEEP[name] : undefined;
  return deep === undefined ? undefined : { deep, ink: SNOW[theme] };
};

/** Draws a thing as it looks in a season. Snow on top of it comes after, see `snowOn`. */
export function drawInSeason(
  pen: Pen,
  name: SeasonalName,
  season: SeasonNumber,
  theme: ThemeName,
): void {
  if (name === 'warm:grass') {
    // Dry from summer to autumn, and green again with the rain.
    if (season === 1 || season === 2) dryGrass(pen, theme);
    else CHANGING.grass.draw(pen);
    return;
  }
  const usual = CHANGING[name];
  if (season === SUMMER) return usual.draw(pen);
  switch (name) {
    case 'leafyA':
    case 'leafyB':
    case 'leafyC':
      if (season === WINTER) return bareTree(pen, name === 'leafyB' ? 0.88 : 1, theme);
      usual.draw(withLeaves(pen, season === 0 ? SPRING[theme] : AUTUMN[theme][name]));
      if (season === 0 && name === 'leafyB') dots(pen, BLOSSOM[theme], 1.05, TREE_BLOSSOMS);
      return;
    case 'firA':
    case 'firB':
      if (season !== WINTER) return usual.draw(pen);
      if (name === 'firB') pen.c.scale(1, 0.86);
      return WILD.snowFir.draw(new Pen(pen.c, { ...pen.t, snow: SNOW[theme] }));
    case 'berryBush':
      return bush(pen, season, theme);
    case 'hutLeft':
    case 'weeds':
    case 'flowers':
      return season === 0 ? usual.draw(pen) : drawDry(pen, name, theme);
    case 'grass':
      return grass(pen, season, theme);
    case 'field':
      return season === 2 ? stubble(pen, theme) : ploughed(pen, season, theme);
    case 'reeds':
      if (season !== 2) return usual.draw(pen);
      return usual.draw(
        new Pen(pen.c, { ...pen.t, tree: theme === 'light' ? '#a98d46' : '#77632f' }),
      );
    default: {
      const snowy = season === WINTER && /^(hill|peak)/.test(name);
      return usual.draw(snowy ? new Pen(pen.c, { ...pen.t, ...winterColours(theme) }) : pen);
    }
  }
}

const TREE_BLOSSOMS = [
  ...([
    [-6, -9],
    [-2, -12],
    [2, -7],
  ] as const),
  ...([
    [5, -12],
    [-4, -5],
    [7, -8],
  ] as const),
];
const BUSH_BLOSSOMS = [
  ...([
    [-5.4, -3.4],
    [-1.2, -8],
    [2.8, -4.4],
  ] as const),
  ...([
    [6, -1.6],
    [-1.6, -1],
  ] as const),
];
const LAST_BERRIES = [
  [-1.2, -8],
  [6, -1.6],
] as const;

const withLeaves = (pen: Pen, [tree, tree2]: Leaves): Pen =>
  new Pen(pen.c, { ...pen.t, tree, tree2 });

function dots(
  pen: Pen,
  ink: string,
  radius: number,
  places: readonly (readonly [number, number])[],
): void {
  for (const [x, y] of places) pen.circle(ink, x, y, radius);
}

/** Trunk and boughs, with snow along them. */
function bareTree(pen: Pen, tall: number, theme: ThemeName): void {
  pen.ellipse(pen.t.shadow, 3, 2, 8, 3);
  const boughs = [
    [0, 2, 0, -9],
    [0, -4 / tall, -6, -12],
    [0, -6 / tall, 6, -13],
    [0, -9, -2.4, -18],
    [0, -9, 3.2, -17],
    [-3.4, -8.6, -8, -9],
    [3.4, -9.8, 8.2, -9.6],
    [-4.4, -10, -5.2, -15],
    [4.6, -11, 5.8, -16],
  ] as const;
  boughs.forEach(([x, y, toX, toY], i) => {
    const from = i === 0 ? y : y * tall;
    pen.line(BARK[theme], i === 0 ? 2.4 : i < 3 ? 1.6 : 1.1, x, from, toX, toY * tall);
  });
  for (const [x, y, toX, toY] of boughs.slice(1)) {
    const [from, to] = [y * tall, toY * tall];
    const begin = [x + (toX - x) * 0.35, from + (to - from) * 0.35 - 0.9] as const;
    pen.line(SNOW[theme], 0.9, ...begin, toX, to - 0.9);
  }
}

function bush(pen: Pen, season: SeasonNumber, theme: ThemeName): void {
  if (season === WINTER) {
    pen.ellipse(pen.t.shadow, 2, 2.4, 8, 2.8);
    const twigs = [
      [-8, -5],
      [-4.6, -9],
      [0, -11],
      [4.4, -9],
      [8, -5],
    ] as const;
    for (const [x, y] of twigs) {
      pen.line(BARK[theme], 1.2, 0, 2, x, y);
      pen.line(SNOW[theme], 0.9, x * 0.5, y * 0.5 - 1, x, y - 0.9);
    }
    return;
  }
  const [tree, tree2] = season === 0 ? SPRING[theme] : AUTUMN[theme].berryBush;
  const rounds = [
    [-4.4, -2, 5.2],
    [4.4, -2, 5],
    [0, -6, 6],
  ] as const;
  for (const [x, y, r] of rounds) {
    pen.circle(tree, x, y, r);
    pen.circle(tree2, x - r * 0.25, y - r * 0.3, r * 0.66);
  }
  if (season === 0) dots(pen, theme === 'light' ? '#ffffff' : '#c9cfc9', 0.9, BUSH_BLOSSOMS);
  else dots(pen, BERRY, 1.1, LAST_BERRIES);
}

function grass(pen: Pen, season: SeasonNumber, theme: ThemeName): void {
  if (season === 2) return dryGrass(pen, theme);
  if (season === WINTER) {
    pen.ellipse(SNOW[theme], 0, 0, 3.6, 1.5);
    pen.line(theme === 'light' ? '#a79a76' : '#57584b', 0.8, -1, -3.2, 0, 0, 1.2, -2.8);
    return;
  }
  pen.line(pen.t.tree2, 0.9, -1.5, -3.6, 0, 0, 1.5, -3.6);
  pen.circle(theme === 'light' ? '#fffdf2' : '#c8c9bd', -1.6, -4.2, 1);
  pen.circle('#e6b93f', 1.6, -3.9, 0.9);
}

const ROWS = [-9, -4.5, 0, 4.5, 9];

/** Cut short, with sheaves standing on it. */
function stubble(pen: Pen, theme: ThemeName): void {
  pen.rect(theme === 'light' ? '#dfc888' : '#8b7847', -19, -13, 38, 26, 2);
  for (const y of ROWS) {
    for (let x = -16; x < 17; x += 4) pen.line(pen.t.field2, 1, x, y, x + 1.6, y);
  }
  const sheaves = [
    [-11, -5],
    [2, -8],
    [12, -3],
    [-5, 6],
    [9, 8],
  ] as const;
  for (const [x, y] of sheaves) {
    pen.ellipse(pen.t.shadow, x + 1, y + 1, 3.4, 1.2);
    const left = [x - 2.8, y + 1, x - 1, y - 3, x - 2.6, y - 6];
    pen.shape(pen.t.field, ...left, x + 2.6, y - 6, x + 1, y - 3, x + 2.8, y + 1);
    pen.line(pen.t.roof2, 0.9, x - 1.2, y - 2.8, x + 1.2, y - 2.8);
  }
}

/** Open earth: with the first green in spring, and under snow in winter. */
function ploughed(pen: Pen, season: SeasonNumber, theme: ThemeName): void {
  const winter = season === WINTER;
  const earth = EARTH[theme];
  pen.rect(winter ? mix(earth, SNOW[theme], 0.62) : earth, -19, -13, 38, 26, 2);
  for (const y of ROWS) {
    pen.line(winter ? SNOW[theme] : pen.t.shadow, winter ? 2 : 1.6, -17, y, 17, y);
    if (winter) continue;
    for (let x = -15; x < 17; x += 4) pen.line(SPRING[theme][1], 1.1, x, y, x + 0.6, y - 2);
  }
}
