import type { Pen } from './pen.ts';
import type { Sprite } from './sprite.ts';

const DOOR = '#3d2a1c';
const STONE = '#a9a49a';
const FLINT = '#4a5157';
const FLAKE = '#dfe3e0';
const EARTH = '#80684a';
const EMBER = '#f08a32';
const HIDE = '#c08a58';
const FISH = '#c96f4a';
/** Light and shade laid over any colour, so both themes work. */
const LIGHT = 'rgba(255,250,205,0.22)';
const SHADE = 'rgba(18,34,30,0.2)';

/** A cut log seen from its end. */
function logEnd(pen: Pen, x: number, y: number, radius: number): void {
  pen.circle(pen.t.roof2, x, y, radius);
  pen.circle(pen.t.wall, x, y, radius * 0.66);
  pen.circle(pen.t.shadow, x, y, radius * 0.26);
}

/** A round basket with a woven side. */
function basket(pen: Pen, x: number, y: number, half: number): void {
  const deep = half * 1.15;
  pen.shape(
    pen.t.field2,
    x - half,
    y - deep,
    x + half,
    y - deep,
    x + half * 0.72,
    y,
    x - half * 0.72,
    y,
  );
  pen.line(SHADE, 0.8, x - half * 0.86, y - deep * 0.55, x + half * 0.86, y - deep * 0.55);
  for (const part of [-0.4, 0.05, 0.5]) {
    pen.line(SHADE, 0.7, x + part * half, y - deep + 0.6, x + part * half * 0.8, y - 0.4);
  }
  pen.ellipse(pen.t.field, x, y - deep, half, half * 0.36);
  pen.ellipse(DOOR, x, y - deep, half * 0.72, half * 0.22);
}

/** The five workshops of the Stone era. They stand on the same point as the hut. */
export const WORKSHOPS = {
  /** A roof on poles, open at the front, over a block of stone with flint and flakes around it. */
  knappersHut: {
    box: [-24, -26, 28, 20],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 4, 11, 21, 6);
      pen.shape(DOOR, -14, 8, -13, -9, 14, -9, 15, 8);
      pen.shape(SHADE, -14, 8, -13, -9, 14, -9, 15, 8);
      for (const x of [-15, 16]) pen.line(pen.t.roof2, 2.2, x, 10, x * 0.94, -9);
      pen.path(pen.t.field2, 'M-21 -4Q-15 -13 -11 -22L13 -22Q17 -13 22 -4Z');
      pen.path(pen.t.shadow, 'M6 -22L13 -22Q17 -13 22 -4L11 -4Z');
      for (const x of [-13, -6.5, 0, 6.5, 13]) {
        pen.line(pen.t.shadow, 1.2, x * 0.82, -20, x * 1.2, -5);
      }
      pen.line(pen.t.roof2, 1.8, -12, -22, 14, -22);
      // The block somebody works on, with a piece of flint on it.
      pen.shape(STONE, -8, 9, -7, 2, -2, 0, 5, 1, 8, 9);
      pen.shape(LIGHT, -7, 2, -2, 0, 5, 1, 0, 4);
      pen.shape(SHADE, 5, 1, 8, 9, 2, 9, 1, 4);
      pen.shape(FLINT, -4, 1, -2.4, -4, 1.4, -4.4, 3, 0.6, 0, 2);
      pen.shape(FLAKE, -2.4, -4, 1.4, -4.4, -0.4, -1);
      // Lumps of flint waiting, and what was struck off.
      pen.shape(FLINT, -19, 15, -18, 10.6, -14, 10, -12, 13, -13.4, 16);
      pen.shape(FLAKE, -18, 10.6, -14, 10, -15.4, 12.6);
      pen.shape(FLINT, -12, 17, -10.6, 14, -7.6, 14.4, -7, 17);
      for (const [x, y] of [
        [-2, 13],
        [3, 15.6],
        [8, 13.4],
        [13, 15],
      ] as const) {
        pen.shape(FLAKE, x - 1.8, y + 0.8, x, y - 1.4, x + 1.8, y + 0.4);
      }
    },
  },
  /** Tall and narrow, open at the top for the smoke, with fish drying on a rack. */
  smokehouse: {
    box: [-20, -42, 31, 20],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 5, 11, 18, 5.4);
      for (const x of [-4, 0, 4]) pen.line(pen.t.roof2, 1.8, x * 0.4, -28, -x, -38);
      pen.path(pen.t.roof2, 'M-13 10Q-10 -14 -3.4 -32L3.4 -32Q10 -14 13 10Z');
      pen.path(pen.t.shadow, 'M1.4 -32L3.4 -32Q10 -14 13 10L4 10Z');
      for (const y of [-23, -13, -3]) {
        const half = 4.6 + (y + 23) * 0.235;
        pen.curve(pen.t.shadow, 1.3, -half, y, 0, y + 3, half, y);
      }
      pen.ellipse(DOOR, 0, -32, 3.4, 1.3);
      pen.path(DOOR, 'M-4.4 10L-4 1Q0 -3.6 4 1L4.4 10Z');
      pen.ellipse(EMBER, 0, 8.4, 2.9, 1.5);
      pen.ellipse('#ffd873', 0, 8.7, 1.5, 0.8);
      // The rack.
      for (const x of [15, 27]) {
        pen.line(pen.t.roof2, 1.6, x - 2, 13, x, -4);
        pen.line(pen.t.roof2, 1.6, x + 2, 13, x, -4);
      }
      pen.line(pen.t.roof2, 1.6, 13, -3, 29, -3);
      for (const x of [17.4, 21, 24.6]) {
        pen.ellipse(FISH, x, 2, 1.5, 3.8);
        pen.shape(FISH, x, 4.6, x - 1.7, 8, x + 1.7, 8);
        pen.ellipse(LIGHT, x - 0.5, 1.6, 0.6, 2.6);
      }
    },
  },
  /** A hut covered in hides, beside a large hide stretched on a frame. */
  tannery: {
    box: [-27, -27, 31, 20],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 0, 11, 25, 6);
      pen.path(HIDE, 'M-24 10Q-23 -14 -10 -18Q4 -14 5 10Z');
      pen.path(pen.t.shadow, 'M-10 -18Q4 -14 5 10L-3 10Q-3 -8 -10 -18Z');
      pen.path(pen.t.wall, 'M-23.4 2Q-21 -13 -10 -18Q-12 -8 -15 0Z');
      pen.line(pen.t.roof2, 1.2, -23, 2.4, -15, 0.4, -10, -17.6);
      pen.line(pen.t.roof2, 1.6, -13, -23, -10, -18, -7, -23);
      pen.path(DOOR, 'M-14 10Q-13 1 -9.6 -2Q-6 1 -5 10Z');
      // The hide on its frame, tied at the corners.
      const [left, right, top, foot] = [9, 28, -16, 13];
      pen.line(pen.t.roof2, 2, left, foot, left, top);
      pen.line(pen.t.roof2, 2, right, foot, right, top);
      pen.line(pen.t.roof2, 2, left - 2, top + 2, right + 2, top + 2);
      pen.line(pen.t.roof2, 2, left - 1, 8, right + 1, 8);
      for (const [x, y, u, v] of [
        [left, -12, 13, -9],
        [right, -12, 24, -9],
        [left, 5, 13, 2],
        [right, 5, 24, 2],
      ] as const) {
        pen.line(pen.t.wall, 0.8, x, y, u, v);
      }
      pen.path(
        pen.t.wall,
        'M12 -10Q15 -8 16.6 -12L20.4 -12Q22 -8 25 -10Q23 -5 23.4 -3Q23 0 25 3.4Q21 2 18.5 5.4Q16 2 12 3.4Q14 0 13.6 -3Q14 -5 12 -10Z',
      );
      pen.path(HIDE, 'M18.5 -9Q21 -4 18.5 2Q16 -4 18.5 -9Z');
      // A bowl of water for soaking.
      pen.ellipse(pen.t.roof2, 1, 14.4, 6, 3);
      pen.ellipse(pen.t.water, 1, 13.6, 4.8, 1.9);
    },
  },
  /** Low and wide with woven walls, between bundles of reeds and finished baskets. */
  weaverHut: {
    box: [-29, -26, 31, 21],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 3, 11, 25, 6);
      pen.rect(pen.t.field, -15, -4, 30, 14);
      for (let row = 0; row < 4; row++) {
        for (let x = -14 + (row % 2) * 3; x < 14; x += 6) {
          pen.line(pen.t.field2, 1.5, x, -1.4 + row * 3.2, Math.min(14, x + 2.8), -1.4 + row * 3.2);
        }
      }
      for (const x of [-15, 15]) pen.line(pen.t.roof2, 2, x, 10, x, -4);
      pen.rect(DOOR, -4, 0, 8, 10);
      pen.path(pen.t.field2, 'M-21 0Q-16 -15 0 -21Q16 -15 21 0Z');
      pen.path(pen.t.shadow, 'M0 -21Q16 -15 21 0L7 0Q7 -12 0 -21Z');
      for (const x of [-13, -6.5, 0, 6.5, 13]) {
        pen.line(pen.t.shadow, 1.2, x * 0.4, -17, x * 1.15, -1.4);
      }
      // Reeds, tied in a bundle.
      for (const x of [-4, -2, 0, 2, 4]) {
        pen.line(pen.t.tree2, 1.5, -22 + x * 0.5, 13, -22 + x, -10 - (x % 4 ? 2 : 0));
        pen.line(
          pen.t.roof2,
          2,
          -22 + x * 0.98,
          -9 - (x % 4 ? 2 : 0),
          -22 + x,
          -13 - (x % 4 ? 2 : 0),
        );
      }
      pen.line(pen.t.wall, 1.6, -24.4, 4, -19.6, 4);
      basket(pen, 26, 11, 4.4);
      basket(pen, 17.4, 16, 5.4);
      basket(pen, 9.6, 17, 3.4);
    },
  },
  /** A mound of earth over burning wood, with smoke holes and logs ready beside it. */
  charcoalKiln: {
    box: [-22, -20, 32, 20],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 3, 11, 23, 6);
      const mound = 'M-20 11Q-18 -8 -4 -14Q0 -16 4 -14Q15 -8 17 11Q-2 15 -20 11Z';
      pen.path(EARTH, mound);
      pen.c.save();
      pen.c.clip(new Path2D(mound));
      pen.ellipse(LIGHT, -9, -4, 9, 12, 0.5);
      pen.ellipse(SHADE, 14, 4, 9, 18, -0.3);
      // Turf keeps the air out. It covers the top and grows around the foot.
      pen.path(
        pen.t.tree2,
        'M-15 -5Q-10 -18 0 -18Q11 -18 14 -4Q10 -7 8 -3Q5 -8 2 -4Q-2 -9 -5 -3Q-8 -7 -10 -2Q-12 -6 -15 -5Z',
      );
      pen.path(SHADE, 'M4 -18Q11 -18 14 -4Q10 -7 8 -3Q6 -7 4 -6Z');
      pen.path(pen.t.tree2, 'M-22 14L-21 6Q-17 6 -15 10Q-12 7 -9 13L-9 16Z');
      pen.path(pen.t.tree2, 'M18 14L17 6Q14 6 12 9.4Q10 8 8 13L8 16Z');
      pen.c.restore();
      pen.ellipse(DOOR, 0, -14, 3.6, 1.7);
      pen.ellipse(EMBER, 0, -13.8, 1.8, 0.8);
      pen.path(DOOR, 'M-4 12.6Q-4 4.6 0 4.2Q4 4.6 4 12.4Z');
      pen.ellipse(EMBER, 0, 10.6, 2.6, 1.9);
      pen.ellipse('#ffd873', 0, 11, 1.4, 1);
      for (const [x, y] of [
        [17, 14],
        [22.6, 14],
        [28.2, 14],
        [19.8, 9.2],
        [25.4, 9.2],
        [22.6, 4.4],
      ] as const) {
        logEnd(pen, x, y, 2.9);
      }
    },
  },
} satisfies Record<string, Sprite>;
