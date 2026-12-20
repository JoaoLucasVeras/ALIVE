import type { Pen } from './pen.ts';
import type { Sprite } from './sprite.ts';

const DOOR = '#5b3d29';
const STONE = '#a9a49a';
const FIRE = '#f2a33c';

/** The mockup's house: a wall with a pointed roof. 0,0 is the middle of the wall. */
function house(pen: Pen, x: number, y: number, width: number, height: number, roof: number): void {
  const left = x - width / 2;
  const top = y - height / 2;
  pen.rect(pen.t.shadow, left + 2, top + 3, width, height);
  pen.rect(pen.t.wall, left, top, width, height);
  pen.shape(pen.t.roof, left - 2, top + 1, x, top - roof, left + width + 2, top + 1);
  pen.shape(pen.t.roof2, x, top - roof, left + width + 2, top + 1, x + width * 0.12, top + 1);
}

function door(pen: Pen, x: number, bottom: number, width = 2, height = 3.4): void {
  pen.rect(DOOR, x - width / 2, bottom - height, width, height);
}

export const BUILDINGS = {
  hut: {
    box: [-9, -12, 12, 9],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 2, 4.4, 8, 3);
      pen.shape(pen.t.field2, -7, 4.5, -2.4, -6, 2.4, -6, 7, 4.5);
      pen.shape(pen.t.shadow, 1, -6, 2.4, -6, 7, 4.5, 2.6, 4.5);
      pen.line(pen.t.roof2, 1, -2.6, -9, 1, -5.4);
      pen.line(pen.t.roof2, 1, 2.6, -9, -1, -5.4);
      pen.shape(DOOR, -1.8, 4.5, 0, 0, 1.8, 4.5);
    },
  },
  villageHouse: {
    box: [-9, -12, 10, 9],
    draw(pen) {
      house(pen, 0, 0, 11, 8, 6);
      door(pen, -1.6, 4);
    },
  },
  townHouse: {
    box: [-10, -19, 12, 10],
    draw(pen) {
      pen.rect(pen.t.roof2, 3, -14.5, 2.4, 6);
      house(pen, 0, -1, 13, 13, 7);
      pen.rect(DOOR, -3.8, -4.4, 2, 2.4);
      pen.rect(DOOR, 1.8, -4.4, 2, 2.4);
      door(pen, 0, 5.5, 2.6, 4);
    },
  },
  cityHouse: {
    box: [-14, -24, 15, 12],
    draw(pen) {
      house(pen, 4, 0, 14, 14, 7);
      house(pen, -4, -2, 13, 18, 7);
      for (const y of [-7.6, -3]) {
        for (const x of [-7.4, -2.6]) pen.rect(DOOR, x, y, 2, 2.6);
      }
      for (const x of [4.6, 7.8]) pen.rect(DOOR, x, -2.6, 1.8, 2.4);
      door(pen, -4, 7, 3, 4.4);
    },
  },
  storehouse: {
    box: [-14, -15, 16, 10],
    draw(pen) {
      house(pen, 0, 0, 22, 10, 8);
      pen.rect(pen.t.field2, -3.6, -2.6, 7.2, 7.6);
      pen.line(DOOR, 0.9, -3.6, -2.6, 3.6, 5);
      pen.line(DOOR, 0.9, 3.6, -2.6, -3.6, 5);
    },
  },
  market: {
    box: [-15, -12, 17, 9],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 2, 5, 14, 3);
      for (const x of [-11, 11]) pen.line(pen.t.roof2, 1.4, x, 5, x, -5);
      pen.rect(pen.t.wall, -11, 0, 22, 4.6);
      const goods = [pen.t.field, pen.t.rival, pen.t.tree2, pen.t.roof];
      goods.forEach((ink, i) => pen.circle(ink, -8 + i * 5.3, -0.4, 2));
      for (let i = 0; i < 6; i++) {
        const left = -13 + i * 4.33;
        const top = -11 + i * 3.67;
        const ink = i % 2 ? pen.t.snow : pen.t.rival;
        pen.shape(ink, left, -4, top, -9, top + 3.67, -9, left + 4.33, -4);
      }
    },
  },
  kiln: {
    box: [-9, -13, 12, 9],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 2, 4.6, 8.4, 2.8);
      pen.shape(pen.t.roof, -7, 5, -6, -2, -2.6, -7, -2.6, -11, 2.6, -11, 2.6, -7, 6, -2, 7, 5);
      pen.shape(pen.t.roof2, 1, -11, 2.6, -11, 2.6, -7, 6, -2, 7, 5, 3.4, 5);
      pen.rect(DOOR, -3, 0, 6, 5, 2.6);
      pen.ellipse(FIRE, 0, 3.6, 2, 1.4);
    },
  },
  smithy: {
    box: [-13, -18, 13, 10],
    draw(pen) {
      house(pen, -2, 0, 16, 10, 7);
      pen.rect(STONE, 4.4, -16, 4.6, 21);
      pen.rect(pen.t.shadow, 7, -16, 2, 21);
      pen.rect(DOOR, -7, -2, 8, 7, 1);
      pen.circle(FIRE, -3, 2.4, 2);
    },
  },
  mill: {
    box: [-12, -21, 13, 9],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 2, 5, 8, 2.8);
      pen.shape(pen.t.wall, -6.4, 5, -4.2, -9, 4.2, -9, 6.4, 5);
      pen.shape(pen.t.shadow, 1, -9, 4.2, -9, 6.4, 5, 2.4, 5);
      pen.shape(pen.t.roof, -5.6, -8.6, 0, -15, 5.6, -8.6);
      door(pen, -0.6, 5, 3, 4.4);
      const sails = [
        [8, 8],
        [-8, 8],
        [8, -8],
        [-8, -8],
      ] as const;
      for (const [x, y] of sails) {
        pen.line(pen.t.roof2, 1.2, 0, -9, x, y - 9);
        pen.line(pen.t.snow, 2.8, x * 0.45, y * 0.45 - 9, x, y - 9);
      }
      pen.circle(pen.t.roof2, 0, -9, 1.4);
    },
  },
  dock: {
    box: [-15, -8, 17, 8],
    draw(pen) {
      pen.ellipse(pen.t.water, 2, 2, 14, 5);
      pen.rect(pen.t.road, -13, -3, 22, 4);
      for (let x = -10; x < 9; x += 3.6) pen.line(pen.t.roof2, 0.6, x, -2.6, x, 0.6);
      for (const x of [-11, -2, 7]) pen.line(pen.t.roof2, 1.6, x, -5, x, 4);
    },
  },
  landmark: {
    box: [-18, -24, 21, 12],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 3, 7, 17, 3.4);
      pen.rect(STONE, -16, 4, 32, 3.4);
      pen.rect(pen.t.wall, -14, 1, 28, 3.4);
      for (const x of [-11, -4.4, 2.2, 8.8]) {
        pen.rect(pen.t.snow, x, -10, 3, 11);
        pen.rect(pen.t.shadow, x + 1.9, -10, 1.1, 11);
      }
      pen.rect(pen.t.wall, -14, -13, 28, 3.4);
      pen.shape(pen.t.roof, -16, -13, 0, -22, 16, -13);
      pen.shape(pen.t.roof2, 0, -22, 16, -13, 3, -13);
      pen.circle(pen.t.field, 0, -16, 2);
    },
  },
  field: {
    box: [-10, -8, 10, 8],
    draw(pen) {
      pen.rect(pen.t.field, -8, -6, 16, 12);
      for (let y = -3; y < 6; y += 3.5) pen.line(pen.t.field2, 1, -6.6, y, 6.6, y);
    },
  },
  cart: {
    box: [-9, -9, 10, 8],
    draw(pen) {
      pen.rect(pen.t.shadow, -5, -1, 13, 6);
      pen.rect(pen.t.field, -5, -6.4, 10, 4);
      pen.rect(pen.t.roof2, -6, -4, 12, 6);
      for (const x of [-3.4, 3.4]) {
        pen.circle(DOOR, x, 2.6, 2.2);
        pen.circle(pen.t.road, x, 2.6, 0.9);
      }
    },
  },
  boat: {
    box: [-11, -16, 12, 8],
    draw(pen) {
      pen.curve(pen.t.water2, 1.4, -9, 4.4, 0, 8, 10, 4.4);
      pen.line(pen.t.roof2, 1.2, 0, 1, 0, -14);
      pen.shape(pen.t.snow, 1, -13, 1, -2, 8.4, -2);
      pen.shape(pen.t.wall, -1, -11, -1, -2, -6, -2);
      pen.shape(pen.t.roof2, -9, 0, 9.6, 0, 6, 4.8, -6, 4.8);
    },
  },
  villager: {
    box: [-4, -9, 5, 4],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 0.8, 2, 2.8, 1.1);
      pen.shape('#8a5a3c', -2.1, 2, -1.2, -3.4, 1.2, -3.4, 2.1, 2);
      pen.circle('#3d2f22', 0, -5.4, 1.9);
      pen.circle('#c99468', 0, -4.8, 1.5);
    },
  },
} satisfies Record<string, Sprite>;
