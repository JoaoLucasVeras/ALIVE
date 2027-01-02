import type { ThemeName } from '../../theme.ts';
import { themeName } from '../season-colours.ts';
import { Pen } from './pen.ts';
import type { Sprite } from './sprite.ts';

/** From the approved mockup of land left empty by a famine, look 1, "Left behind". */
const COLOURS = {
  light: { thatch: '#a89a78', moss: '#7f9a55', wall: '#7c6552', wood: '#9c8264', dark: '#2e2118' },
  dark: { thatch: '#6a6350', moss: '#4f6338', wall: '#4b3d33', wood: '#6b5946', dark: '#17110d' },
} as const;
const PETALS = { light: '#fdf6ec', dark: '#c9c6ba' };
const HEART = '#e0ab3c';
/** In autumn and winter weeds are dry. */
const DRY = {
  light: { tree: '#a3905f', tree2: '#c0ae7c' },
  dark: { tree: '#5f553b', tree2: '#786c4c' },
};

const ROOF = 'M-20 1Q-9 -12 0 -26Q9 -12 20 1Z';
const MOSS = [
  [-9.5, -3.4, 4.6, 2],
  [5.6, -9.6, 3.4, 2],
  [11.6, -2, 3.2, 1.5],
] as const;
const FLOWERS = [
  [-5.8, -5.4],
  [-2.6, -8.2],
  [3.4, -7],
  [6.4, -4.6],
] as const;

function tuft(pen: Pen, x: number, y: number, tall = 1): void {
  pen.line(pen.t.tree, 1.5, x - 2.6, y - 5 * tall, x, y, x + 0.4, y - 7.5 * tall);
  pen.line(pen.t.tree2, 1.3, x, y, x + 3.2, y - 5.4 * tall);
}

/** The hut of mockup 0.1, closed up: a pale roof with moss, and boards across the door. */
function closedHut(pen: Pen, theme: ThemeName): void {
  const { thatch, moss, wall, wood, dark } = COLOURS[theme];
  pen.ellipse(pen.t.shadow, 4, 11, 21, 6);
  pen.rect(wall, -14, -2, 28, 12);
  pen.rect(dark, -4, 1, 8, 9);
  pen.path(thatch, ROOF);
  for (const x of [-11, -4, 4, 11]) pen.line(pen.t.shadow, 1.2, x * 0.25, -20, x, 0);
  for (const [x, y, wide, high] of MOSS) pen.ellipse(moss, x, y, wide, high, x < 0 ? -0.5 : 0.7);
  pen.line(wood, 2, -5.6, 3, 5.6, 8.2);
  pen.line(wood, 2, -5.6, 8.2, 5.6, 3);
  tuft(pen, -14, 12);
  tuft(pen, 10, 12.4, 0.8);
  tuft(pen, 16, 11, 1.05);
}

/** What is seen where nobody lives any more. */
export const LEFT_EMPTY = {
  hutLeft: { box: [-23, -29, 28, 20], draw: (pen) => closedHut(pen, themeName(pen.t)) },
  weeds: {
    box: [-9, -12, 10, 3],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 1, 0.6, 7, 1.8);
      tuft(pen, -4, 0, 0.9);
      tuft(pen, 0.4, 1, 1.25);
      tuft(pen, 4.6, 0.2, 0.85);
    },
  },
  flowers: {
    box: [-9, -12, 10, 3],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 1, 0.6, 7, 1.8);
      tuft(pen, -3.4, 0.4, 1);
      tuft(pen, 3, 0.8, 0.9);
      for (const [x, y] of FLOWERS) {
        pen.circle(PETALS[themeName(pen.t)], x, y, 1.5);
        pen.circle(HEART, x, y, 0.6);
      }
    },
  },
} satisfies Record<string, Sprite>;

/** The same in autumn and winter, when no flowers are out. */
export function drawDry(pen: Pen, name: keyof typeof LEFT_EMPTY, theme: ThemeName): void {
  const dry = new Pen(pen.c, { ...pen.t, ...DRY[theme] });
  if (name === 'hutLeft') closedHut(dry, theme);
  else LEFT_EMPTY.weeds.draw(dry);
}
