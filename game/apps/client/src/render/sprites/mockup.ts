import type { Sprite } from './sprite.ts';

const BERRY = '#b8433a';
const DOOR = '#3d2a1c';

/** The poles of a hut going up. `top` is how high they reach. */
const poles = (top: number, beam = false): Sprite => ({
  box: [-23, -29, 28, 20],
  draw(pen) {
    pen.ellipse(pen.t.shadow, 4, 11, 21, 6);
    for (const x of [-15, -5, 5, 15]) pen.line(pen.t.roof2, 2, x, 10, x * 0.25, top);
    if (beam) pen.line(pen.t.roof2, 2, -12, 0, 12, 0);
  },
});

/** The drawings of the mockup's Stone era camp, shape for shape. */
export const FROM_MOCKUP = {
  stump: {
    box: [-5, -5, 5, 5],
    draw(pen) {
      pen.rect(pen.t.roof2, -3, -2, 6, 5);
      pen.ellipse(pen.t.wall, 0, -2, 3.2, 1.7);
    },
  },
  wave: {
    box: [-2, -4, 12, 2],
    draw(pen) {
      pen.curve(pen.t.water2, 1.2, 0, 0, 5, -3, 10, 0);
    },
  },
  grass: {
    box: [-4, -6, 4, 2],
    draw(pen) {
      pen.line(pen.t.plains2, 1, -1.5, -4, 0, 0, 1.5, -4);
    },
  },
  tent: {
    box: [-16, -27, 23, 9],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 4, 2, 15, 4.5);
      pen.shape(pen.t.wall, -13, 0, 0, -19, 13, 0);
      pen.shape(pen.t.shadow, 0, -19, 13, 0, 4, 0);
      pen.shape(pen.t.roof2, -4, 0, 0, -10, 4, 0);
      pen.line(pen.t.roof2, 1.2, -2, -23, 0, -19, 2, -23);
    },
  },
  hut: {
    box: [-23, -29, 28, 20],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 4, 11, 21, 6);
      pen.rect(pen.t.roof2, -14, -2, 28, 12);
      pen.rect(DOOR, -4, 1, 8, 9);
      pen.path(pen.t.field2, 'M-20 1Q-9 -12 0 -26Q9 -12 20 1Z');
      for (const x of [-11, -4, 4, 11]) pen.line(pen.t.shadow, 1.2, x * 0.25, -20, x, 0);
    },
  },
  /** A hut going up, in three steps. */
  hutPoles1: poles(-0.9),
  hutPoles2: poles(-14.5),
  hutPoles3: poles(-24, true),
  houseFrame: {
    box: [-13, -23, 13, 3],
    draw(pen) {
      pen.line(pen.t.roof2, 1.8, -10, 0, -10, -11, 0, -20, 10, -11, 10, 0);
      pen.line(pen.t.roof2, 1.8, -10, -11, 10, -11);
    },
  },
  /** The first posts of a house, where little is built. */
  housePosts: {
    box: [-11, -14, 11, 2],
    draw(pen) {
      for (const x of [-9, 9]) pen.line(pen.t.roof2, 1.8, x, 0, x, -12);
    },
  },
  /** 0,0 is the middle of its wall. */
  smallHouse: {
    box: [-9, -12, 10, 9],
    draw(pen) {
      pen.rect(pen.t.shadow, -3.5, -1, 11, 8);
      pen.rect(pen.t.wall, -5.5, -4, 11, 8);
      pen.shape(pen.t.roof, -6.5, -3.4, 0, -10, 6.5, -3.4);
    },
  },
  log: {
    box: [-1, -1, 20, 5],
    draw(pen) {
      pen.rect(pen.t.roof2, 0, 0, 16, 4);
      pen.circle(pen.t.wall, 16, 2, 2);
    },
  },
  /** A bowl of food, beside the fire. */
  bowl: {
    box: [-5, -3, 5, 3],
    draw(pen) {
      pen.ellipse(pen.t.wall, 0, 0, 3.6, 1.8);
      pen.ellipse(pen.t.field2, 0, -0.6, 2.5, 1.1);
    },
  },
  bench: {
    box: [-10, 0, 4, 5],
    draw(pen) {
      pen.rect(pen.t.roof2, -9, 1, 12, 3);
    },
  },
  spark: {
    box: [-2, -2, 2, 2],
    draw(pen) {
      pen.circle('#f0be50', 0, 0, 1.5);
    },
  },
  fencePost: {
    box: [-2, -11, 2, 2],
    draw(pen) {
      pen.line(pen.t.roof2, 2.4, 0, 0, 0, -9);
    },
  },
  /** The torch of somebody who shares what they know. */
  torchGlow: {
    box: [-14, -14, 14, 14],
    draw(pen) {
      pen.glow('255,190,80', 0.9, 13);
    },
  },
  basket: {
    box: [-7, -7, 9, 7],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 1.5, 3, 5.5, 2);
      pen.shape(pen.t.field2, -5, -2, 5, -2, 3.6, 3.4, -3.6, 3.4);
      pen.ellipse(BERRY, 0, -2.4, 4.6, 2.1);
    },
  },
  firewood: {
    box: [-8, 1, 8, 10],
    draw(pen) {
      pen.line('#4d3524', 2.4, -5, 7, 5, 4);
      pen.line('#4d3524', 2.4, 5, 7, -5, 4);
    },
  },
  /** 0,0 is the foot of the flame, so it can stretch upward as it flickers. */
  flame: {
    box: [-6, -15, 6, 2],
    draw(pen) {
      pen.path('#f08a32', 'M-4 0Q-4 -7 0 -13Q4 -7 4 0Z');
      pen.ellipse('#ffd873', 0, -3, 1.9, 3.6);
    },
  },
  fireGlow: {
    box: [-47, -47, 47, 47],
    draw(pen) {
      pen.glow('255,170,70', 0.55, 46, 1);
    },
  },
  /** One puff of the smoke seen far off. The map grows it and makes it see-through. */
  haze: {
    box: [-11, -11, 11, 11],
    draw(pen) {
      pen.glow('112,120,117', 1, 10);
    },
  },
} satisfies Record<string, Sprite>;
