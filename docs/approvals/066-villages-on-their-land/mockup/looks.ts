// New drawings for land where nobody lives, made from the game's own hut of mockup 0.1.
import { themeName } from '../../../../game/apps/client/src/render/season-colours.ts';
import { Pen } from '../../../../game/apps/client/src/render/sprites/pen.ts';
import type { Sprite } from '../../../../game/apps/client/src/render/sprites/sprite.ts';

const C = {
  light: { thatch: '#a89a78', dull: '#8d8163', moss: '#7f9a55', wall: '#7c6552', wood: '#9c8264', dark: '#2e2118', straw: '#b5a47c' },
  dark: { thatch: '#6a6350', dull: '#565041', moss: '#4f6338', wall: '#4b3d33', wood: '#6b5946', dark: '#17110d', straw: '#756b50' },
} as const, of = (pen: Pen) => C[themeName(pen.t)];
const tuft = (pen: Pen, x: number, y: number, tall = 1): void => { pen.line(pen.t.tree, 1.5, x - 2.6, y - 5 * tall, x, y, x + 0.4, y - 7.5 * tall); pen.line(pen.t.tree2, 1.3, x, y, x + 3.2, y - 5.4 * tall); };
const walls = (pen: Pen): void => { pen.ellipse(pen.t.shadow, 4, 11, 21, 6); pen.rect(of(pen).wall, -14, -2, 28, 12); };
const ROOF = 'M-20 1Q-9 -12 0 -26Q9 -12 20 1Z', strips = (pen: Pen): void => { for (const x of [-11, -4, 4, 11]) pen.line(pen.t.shadow, 1.2, x * 0.25, -20, x, 0); };

export const LEFT = {
  /** Closed up: a pale roof with moss, boards across the door and grass at the foot. */
  hutLeft: { box: [-23, -29, 28, 20], draw(pen) {
    const c = of(pen); walls(pen); pen.rect(c.dark, -4, 1, 8, 9); pen.path(c.thatch, ROOF); strips(pen);
    for (const [x, y, a, b] of [[-9.5, -3.4, 4.6, 2], [5.6, -9.6, 3.4, 2], [11.6, -2, 3.2, 1.5]] as const) pen.ellipse(c.moss, x, y, a, b, x < 0 ? -0.5 : 0.7);
    pen.line(c.wood, 2, -5.6, 3, 5.6, 8.2); pen.line(c.wood, 2, -5.6, 8.2, 5.6, 3);
    tuft(pen, -14, 12); tuft(pen, 10, 12.4, 0.8); tuft(pen, 16, 11, 1.05);
  } },
  /** Falling apart: the roof has sunk in, poles show through holes, and a bush grows at the wall. */
  hutRuin: { box: [-23, -29, 28, 20], draw(pen) {
    const c = of(pen); walls(pen); pen.rect(c.dark, -4, 0, 8, 10); pen.shape(c.dark, 6, -2, 14, -2, 14, 5, 9, 2);
    pen.path(c.dull, 'M-20 2Q-11 -8 -4 -21L-1 -17L3 -19Q9 -9 18 3L9 0L2 2Z'); pen.path(c.thatch, 'M-20 2Q-11 -8 -4 -21L-2 -12L-6 -4L-4 2Z');
    pen.path(c.dark, 'M1 -13Q8 -9 9 -3L3 -2Q-1 -7 1 -13Z'); for (const [x, y, a, b] of [[2, -16, 7.5, -1.6], [6, -12, 2, -1.6], [-4, -21, -2, -25.5], [3, -19, 4.6, -24]] as const) pen.line(c.wood, 1.5, x, y, a, b);
    for (const x of [-13, -8]) pen.line(pen.t.shadow, 1.1, x * 0.5 - 1, -12, x, 0);
    pen.ellipse(c.moss, -11, -3, 4.6, 2.1, -0.6);
    for (const [x, y, a, b] of [[10, 13, 17, 14.6], [14, 11.6, 20, 11], [-2, 14, 4, 15.4]] as const) pen.line(c.straw, 1.3, x, y, a, b);
    for (const [x, y, r] of [[-15, 8, 4.6], [-11.4, 10, 3.6], [-17.4, 11, 3.4]] as const) { pen.circle(pen.t.tree, x, y, r); pen.circle(pen.t.tree2, x - r * 0.25, y - r * 0.3, r * 0.64); }
    tuft(pen, 15, 11.4, 1.1); tuft(pen, 7, 12.6, 0.8);
  } },
  /** What grows where nobody walks any more. */
  weeds: { box: [-9, -12, 10, 3], draw(pen) { pen.ellipse(pen.t.shadow, 1, 0.6, 7, 1.8); tuft(pen, -4, 0, 0.9); tuft(pen, 0.4, 1, 1.25); tuft(pen, 4.6, 0.2, 0.85); } },
  flowers: { box: [-9, -12, 10, 3], draw(pen) { pen.ellipse(pen.t.shadow, 1, 0.6, 7, 1.8); tuft(pen, -3.4, 0.4, 1); tuft(pen, 3, 0.8, 0.9); for (const [x, y] of [[-5.8, -5.4], [-2.6, -8.2], [3.4, -7], [6.4, -4.6]] as const) { pen.circle(themeName(pen.t) === 'light' ? '#fdf6ec' : '#c9c6ba', x, y, 1.5); pen.circle('#e0ab3c', x, y, 0.6); } } },
} satisfies Record<string, Sprite>;
/** In autumn and winter weeds are dry, and no flowers are out. */
const DRY = { light: { tree: '#a3905f', tree2: '#c0ae7c' }, dark: { tree: '#5f553b', tree2: '#786c4c' } };
export const dried = (pen: Pen): Pen => new Pen(pen.c, { ...pen.t, ...DRY[themeName(pen.t)] });
