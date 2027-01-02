import type { Theme, ThemeName } from '../../theme.ts';
import { mix, themeName } from '../season-colours.ts';
import { FROM_MOCKUP } from './mockup.ts';
import { NATURE } from './nature.ts';
import { Pen } from './pen.ts';
import { drawInSeason } from './seasonal.ts';
import type { Sprite } from './sprite.ts';
import { TOWNS } from './towns.ts';
import { WILD } from './wild.ts';

/** Colours of droughts and floods, as Lucas approved them on 2027-01-01. */
export const HARD_COLOURS = {
  light: {
    dust: '#d9b982',
    crack: '#8d6a3c',
    bed: '#cdb185',
    leaf: '#a3935a',
    leaf2: '#c1b074',
    straw: '#c9a95c',
    bark: '#7d5b43',
    flood: '#a5bcae',
    flood2: '#cbdcd3',
    shore: '#b0b07a',
    silt: '#8a6d48',
    sprout: '#6fa53f',
  },
  dark: {
    dust: '#82683f',
    crack: '#3d2c18',
    bed: '#8b7450',
    leaf: '#5f5533',
    leaf2: '#7b6d41',
    straw: '#8f783f',
    bark: '#4d392b',
    flood: '#476670',
    flood2: '#64858c',
    shore: '#4c5233',
    silt: '#3f3120',
    sprout: '#6d9a45',
  },
} as const satisfies Record<ThemeName, Record<string, string>>;
const of = (pen: Pen) => HARD_COLOURS[themeName(pen.t)],
  inked = (pen: Pen, more: Partial<Theme>): Pen => new Pen(pen.c, { ...pen.t, ...more });

/** Boughs that show, and a few dull leaves that are left. */
const thirsty = (tall: number, turn: number): Sprite => ({
  box: [-14, -24, 17, 7],
  draw(pen) {
    const c = of(pen);
    pen.ellipse(pen.t.shadow, 3, 2, 8, 3);
    for (const [w, x, y, a, b] of [
      [2.4, 0, 2, 0, -9],
      [1.6, 0, -4, -6, -12],
      [1.6, 0, -6, 6, -13],
      [1.1, 0, -9, -2.4, -18],
      [1.1, 0, -9, 3.2, -17],
      [1.1, -3.4, -8.6, -8, -9],
      [1.1, 3.4, -9.8, 8.2, -9.6],
    ] as const)
      pen.line(c.bark, w, x, y * (y < 0 ? tall : 1), a, b * tall);
    for (const [i, [x, y, r]] of (
      [
        [-7.4, -10.4, 3],
        [-2.6, -17.6, 3.1],
        [3.4, -16.6, 2.7],
        [7.6, -10.6, 2.8],
        [-5, -13.4, 2.4],
        [0.6, -12.6, 2.3],
        [5.6, -13.6, 2.2],
      ] as const
    ).entries()) {
      if ((i + turn) % 3 === 0) continue;
      pen.circle(c.leaf, x, y * tall, r);
      pen.circle(c.leaf2, x - r * 0.3, y * tall - r * 0.35, r * 0.6);
    }
    pen.circle(c.leaf, 5, 3, 0.9);
    pen.circle(c.leaf2, -4, 2.6, 0.8);
  },
});
const DRY = {
  leafyA: thirsty(1, 0),
  leafyB: thirsty(0.88, 1),
  leafyC: thirsty(0.96, 2),
  firA: {
    box: WILD.firA.box,
    draw: (pen) => WILD.firA.draw(inked(pen, { tree: of(pen).leaf, tree2: of(pen).leaf2 })),
  },
  firB: {
    box: WILD.firB.box,
    draw: (pen) => WILD.firB.draw(inked(pen, { tree: of(pen).leaf, tree2: of(pen).leaf2 })),
  },
  berryBush: {
    box: WILD.berryBush.box,
    draw(pen) {
      const c = of(pen);
      pen.ellipse(pen.t.shadow, 2, 2.4, 8, 2.8);
      for (const [x, y] of [
        [-8, -5],
        [-4.6, -9],
        [0, -11],
        [4.4, -9],
        [8, -5],
      ] as const) {
        pen.line(c.bark, 1.2, 0, 2, x, y);
        pen.circle(c.leaf, x * 0.86, y * 0.9, 2.3);
        pen.circle(c.leaf2, x * 0.86 - 0.6, y * 0.9 - 0.7, 1.3);
      }
      pen.circle('#b8433a', -3.4, -4.4, 1.1);
    },
  },
  grass: {
    box: FROM_MOCKUP.grass.box,
    draw: (pen) => pen.line(of(pen).straw, 1, -2.2, -2.6, 0, 0, 0.4, -3.8, 0, 0, 2.4, -2),
  },
  reeds: {
    box: NATURE.reeds.box,
    draw: (pen) => NATURE.reeds.draw(inked(pen, { water: of(pen).bed, tree: of(pen).straw })),
  },
  // Bare, cracked earth shows between what still stands.
  field: {
    box: TOWNS.field.box,
    draw(pen) {
      const c = of(pen);
      pen.rect(c.bed, -19, -13, 38, 26, 2);
      for (const line of [
        [-19, -4, -11, -6, -6, -12],
        [-11, -6, -8, 3, -14, 12],
        [-8, 3, 3, 1, 8, -8, 5, -13],
        [3, 1, 8, 9, 6, 13],
        [8, -8, 19, -5],
        [8, 9, 19, 6],
      ])
        pen.line(c.crack, 0.9, ...line);
      for (let y = -9, row = 0; y < 12; y += 4.5, row++)
        for (let x = -15, k = row; x < 17; x += 5, k++)
          if (k % 3 !== 1) {
            pen.line(c.straw, 1.1, x, y, x + 0.5, y - 2.2, x + 2.4, y - 1.6);
          }
    },
  },
  hillA: WILD.hillA,
  hillB: WILD.hillB,
  hillC: WILD.hillC,
} satisfies Record<string, Sprite>;
for (const name of ['hillA', 'hillB', 'hillC'] as const) {
  const usual = WILD[name];
  DRY[name] = {
    box: usual.box,
    draw: (pen) =>
      usual.draw(
        inked(pen, {
          hills: mix(pen.t.hills, of(pen).dust, 0.6),
          hills2: mix(pen.t.hills2, of(pen).crack, 0.28),
        }),
      ),
  };
}

/** Standing in the water: its foot is covered, with a ring around it. It is spring, as floods come then here. */
const inWater = (
  name: 'leafyA' | 'leafyB' | 'leafyC' | 'firA' | 'firB' | 'berryBush' | 'reeds',
  wide: number,
): Sprite => ({
  box: name === 'reeds' ? NATURE.reeds.box : WILD[name].box,
  draw(pen) {
    const c = of(pen),
      still = inked(pen, { shadow: 'rgba(0,0,0,0)', water: c.flood });
    drawInSeason(still, name, 0, themeName(pen.t));
    pen.ellipse(c.flood, 0, 2.6, wide * 0.8, 2.2);
    pen.c.save();
    pen.c.scale(1, 0.34);
    pen.c.strokeStyle = c.flood2;
    pen.c.lineWidth = 1.7;
    for (const r of [wide * 0.72, wide * 1.05]) {
      pen.c.beginPath();
      pen.c.arc(0.6, 5, r, r > wide ? 0.3 : 0, r > wide ? 2.9 : 6.3);
      pen.c.stroke();
    }
    pen.c.restore();
  },
});
const WET = {
  leafyA: inWater('leafyA', 9),
  leafyB: inWater('leafyB', 9),
  leafyC: inWater('leafyC', 9),
  firA: inWater('firA', 8),
  firB: inWater('firB', 8),
  berryBush: inWater('berryBush', 9),
  reeds: inWater('reeds', 7),
  grass: {
    box: FROM_MOCKUP.grass.box,
    draw(pen) {
      pen.line(pen.t.tree2, 0.9, -1.2, -3.4, -0.4, -0.6);
      pen.line(pen.t.tree2, 0.9, 1.5, -3, 0.7, -0.6);
      pen.line(of(pen).flood2, 0.8, -3, 0.4, 3, 0.4);
    },
  },
  field: {
    box: TOWNS.field.box,
    draw(pen) {
      const c = of(pen);
      pen.rect(mix(c.flood, c.silt, 0.3), -19, -13, 38, 26, 2);
      for (let y = -9, row = 0; y < 12; y += 4.5, row++) {
        pen.line(c.flood2, 0.9, -16 + row * 2, y + 1.4, -4 + row * 3, y + 1.4);
        for (let x = -15, k = row; x < 17; x += 4, k++)
          if (k % 4) pen.line(pen.t.tree2, 1, x, y, x + 0.7, y - 2.2);
      }
    },
  },
} satisfies Record<string, Sprite>;
const RICH = {
  grass: {
    box: [-5, -8, 5, 2],
    draw(pen) {
      const c = of(pen);
      pen.line(c.sprout, 1.3, -3, -4.4, -0.5, 0, 0, -6, 0.5, 0, 3.2, -4.6);
    },
  },
  /** Dark earth, and every row stands full. */
  field: {
    box: TOWNS.field.box,
    draw(pen) {
      const c = of(pen);
      pen.rect(c.silt, -19, -13, 38, 26, 2);
      for (let y = -8.6; y < 13; y += 4.5) {
        pen.line(pen.t.shadow, 1.6, -17, y + 0.6, 17, y + 0.6);
        for (let x = -16; x < 17.5; x += 2.9) {
          pen.line(c.sprout, 1.4, x, y, x + 0.3, y - 3);
          pen.circle(c.sprout, x + 0.3, y - 2.8, 1);
        }
      }
    },
  },
} satisfies Record<string, Sprite>;

type Named<Prefix extends string, All> = Record<`${Prefix}:${keyof All & string}`, Sprite>;
const named = <Prefix extends string, All extends Record<string, Sprite>>(
  prefix: Prefix,
  all: All,
): Named<Prefix, All> =>
  Object.fromEntries(
    Object.entries(all).map(([name, sprite]) => [`${prefix}:${name}`, sprite]),
  ) as Named<Prefix, All>;
/** What plants and hills look like in dry land, in flood water and on the soil it leaves. */
export const IN_HARD_TIMES = { ...named('dry', DRY), ...named('wet', WET), ...named('rich', RICH) };
type HardName = keyof typeof IN_HARD_TIMES;

/** The drawing of a thing in a hard time. What looks the same then keeps its own. */
export function inHardTimes<Name extends string>(
  name: Name,
  how: 'dry' | 'wet' | 'rich',
): Name | HardName {
  const hard = `${how}:${name.replace(/^warm:/, '')}`;
  return hard in IN_HARD_TIMES ? (hard as HardName) : name;
}
