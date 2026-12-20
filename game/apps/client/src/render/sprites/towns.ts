import type { Pen } from './pen.ts';
import type { Sprite } from './sprite.ts';

const DOOR = '#3d2a1c';
const STONE = '#a9a49a';
const LIGHT = '#f6cf7d';

/** A wall on a stone foot, shaded on the right, with its shadow on the ground. */
function walls(pen: Pen, width: number, top: number): void {
  const half = width / 2;
  pen.ellipse(pen.t.shadow, 4, 11, half + 6, 6);
  pen.rect(pen.t.wall, -half, top, width, 10 - top);
  pen.rect(STONE, -half, 7, width, 3);
  pen.rect(pen.t.shadow, width * 0.15, top, half - width * 0.15, 10 - top);
}

function beams(pen: Pen, width: number, top: number, floors: number[]): void {
  const half = width / 2 - 0.7;
  pen.line(pen.t.roof2, 1.5, -half, 7, -half, top);
  pen.line(pen.t.roof2, 1.5, half, 7, half, top);
  for (const y of floors) pen.line(pen.t.roof2, 1.5, -half, y, half, y);
}

function windows(pen: Pen, ...places: [number, number][]): void {
  for (const [x, y] of places) {
    pen.rect(DOOR, x - 2.4, y - 2.6, 4.8, 5.2, 0.6);
    pen.rect(LIGHT, x - 1.6, y - 1.8, 3.2, 3.6);
    pen.line(DOOR, 0.7, x, y - 1.8, x, y + 1.8);
  }
}

/** A tiled roof seen from its long side. */
function longRoof(pen: Pen, half: number, eaves: number, ridge: number): void {
  const inset = half - 5;
  pen.shape(pen.t.roof, -half, eaves, -inset, ridge, inset, ridge, half, eaves);
  pen.shape(pen.t.shadow, half * 0.3, eaves, half * 0.3, ridge, inset, ridge, half, eaves);
  for (const part of [0.36, 0.7]) {
    const y = ridge + (eaves - ridge) * part;
    const x = inset + 5 * part;
    pen.line(pen.t.shadow, 1.1, -x, y, x, y);
  }
  pen.line(pen.t.roof2, 1.6, -inset, ridge, inset, ridge);
}

/** A steep tiled roof seen from its short side, curved like the hut's. */
function steepRoof(pen: Pen, half: number, eaves: number, ridge: number): void {
  const bend = `${half * 0.46} ${eaves + (ridge - eaves) * 0.46}`;
  pen.path(pen.t.roof, `M${-half} ${eaves}Q-${bend} 0 ${ridge}Q${bend} ${half} ${eaves}Z`);
  pen.path(pen.t.shadow, `M0 ${ridge}Q${bend} ${half} ${eaves}L${half * 0.2} ${eaves}Z`);
  for (const x of [-0.55, -0.2, 0.2, 0.55]) {
    pen.line(pen.t.shadow, 1.1, x * half * 0.3, ridge + 6, x * half, eaves - 1);
  }
}

function chimney(pen: Pen, x: number, top: number, height: number): void {
  pen.rect(STONE, x - 2, top, 4, height);
  pen.rect(pen.t.shadow, x, top, 2, height);
}

/**
 * Homes for later eras. The mockup has none in the Stone era camp's style, so these are new. They
 * stand on the same point and have the same size as the hut.
 */
export const TOWNS = {
  villageHouse: {
    box: [-22, -30, 28, 20],
    draw(pen) {
      chimney(pen, 9, -27, 10);
      walls(pen, 30, -8);
      beams(pen, 30, -8, []);
      pen.rect(DOOR, -4, 0, 8, 10);
      windows(pen, [-9.5, 1], [9.5, 1]);
      longRoof(pen, 20, -6, -23);
    },
  },
  villageCottage: {
    box: [-20, -32, 26, 20],
    draw(pen) {
      walls(pen, 24, -6);
      beams(pen, 24, -6, []);
      pen.rect(DOOR, -8, 1, 7, 9);
      windows(pen, [5.6, 2]);
      steepRoof(pen, 17, -4, -28);
    },
  },
  townHouse: {
    box: [-21, -50, 27, 20],
    draw(pen) {
      walls(pen, 26, -22);
      beams(pen, 26, -22, [-7]);
      pen.rect(DOOR, -4, -1, 8, 11);
      windows(pen, [-7.6, -14], [0, -14], [7.6, -14], [9, 0], [-9, 0]);
      steepRoof(pen, 18, -20, -46);
    },
  },
  townRow: {
    box: [-25, -42, 31, 20],
    draw(pen) {
      chimney(pen, -12, -39, 12);
      walls(pen, 36, -20);
      beams(pen, 36, -20, [-6]);
      pen.rect(DOOR, -13, 0, 8, 10);
      windows(pen, [-11, -13], [0, -13], [11, -13], [2, 1], [11, 1]);
      longRoof(pen, 23, -18, -35);
    },
  },
  townHall: {
    box: [-33, -68, 39, 20],
    draw(pen) {
      walls(pen, 50, -20);
      beams(pen, 50, -20, [-6]);
      windows(pen, [-19, -13], [19, -13], [-19, 1], [19, 1]);
      longRoof(pen, 30, -18, -36);
      pen.rect(pen.t.wall, -9, -42, 18, 52);
      pen.rect(pen.t.shadow, 3, -42, 6, 52);
      pen.rect(STONE, -9, 7, 18, 3);
      pen.path(DOOR, 'M-5 10L-5 1Q0 -5 5 1L5 10Z');
      windows(pen, [0, -14], [0, -33]);
      pen.rect(pen.t.accent, -3.4, -28, 6.8, 9);
      steepRoof(pen, 13, -40, -62);
      pen.line(pen.t.roof2, 1.2, 0, -62, 0, -67);
    },
  },
  cart: {
    box: [-12, -13, 15, 9],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 2, 5, 11, 2.6);
      pen.line(pen.t.roof2, 1.4, 7, 0, 13, 2);
      pen.ellipse(pen.t.field, -3.4, -5, 4, 3.4);
      pen.ellipse(pen.t.field, 3, -5, 4, 3.4);
      pen.ellipse(pen.t.field2, 0, -7, 3.6, 3);
      pen.rect(pen.t.roof2, -8, -4.4, 16, 5.4);
      pen.line(pen.t.shadow, 0.9, -8, -1.7, 8, -1.7);
      for (const x of [-4.6, 4.6]) {
        pen.circle(DOOR, x, 2.4, 3);
        pen.circle(pen.t.field2, x, 2.4, 2);
        pen.circle(DOOR, x, 2.4, 0.8);
      }
    },
  },
  field: {
    box: [-21, -15, 21, 15],
    draw(pen) {
      pen.rect(pen.t.field, -19, -13, 38, 26, 2);
      for (let y = -9; y < 12; y += 4.5) {
        pen.line(pen.t.field2, 1.6, -17, y, 17, y);
        for (let x = -15; x < 17; x += 5) pen.line(pen.t.field2, 0.9, x, y, x + 1, y - 2.6);
      }
    },
  },
} satisfies Record<string, Sprite>;
