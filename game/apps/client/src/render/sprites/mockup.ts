import type { Sprite } from './sprite.ts';

/** The mockup's own drawings, shape for shape. These are the only ones on the map for now. */
export const FROM_MOCKUP = {
  /** Drawn with a radius of 8, and shrunk on the map. */
  tree: {
    box: [-9, -9, 13, 11],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 3.2, 5.6, 8, 4);
      pen.circle(pen.t.tree, 0, 0, 8);
      pen.circle(pen.t.tree2, -2.4, -2.4, 4.4);
    },
  },
  /** Hills and mountains are drawn with a size of 20. */
  hill: {
    box: [-22, -13, 22, 12],
    draw(pen) {
      pen.shape(pen.t.hills2, -20, 10, 0, -11, 20, 10);
      pen.shape(pen.t.shadow, 0, -11, 20, 10, 4, 10);
    },
  },
  mountain: {
    box: [-22, -22, 22, 12],
    draw(pen) {
      pen.shape(pen.t.mountain, -20, 10, 0, -20, 20, 10);
      pen.shape(pen.t.shadow, 0, -20, 20, 10, 4, 10);
      pen.shape(pen.t.snow, -5.6, -9, 0, -20, 5.6, -9);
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
  house: {
    box: [-9, -12, 10, 9],
    draw(pen) {
      pen.rect(pen.t.shadow, -3.5, -1, 11, 8);
      pen.rect(pen.t.wall, -5.5, -4, 11, 8);
      pen.shape(pen.t.roof, -7.5, -3, 0, -10, 7.5, -3);
    },
  },
  field: {
    box: [-10, -8, 10, 8],
    draw(pen) {
      pen.rect(pen.t.field, -8, -6, 16, 12);
      for (let y = -3; y < 6; y += 3.5) pen.line(pen.t.field2, 1, -7, y, 7, y);
    },
  },
  cart: {
    box: [-8, -8, 9, 7],
    draw(pen) {
      pen.rect(pen.t.shadow, -5, -1, 12, 6);
      pen.rect(pen.t.roof2, -6, -4, 12, 7);
      pen.rect(pen.t.field, -5, -6, 10, 3);
    },
  },
  villager: {
    box: [-3, -3, 3, 3],
    draw(pen) {
      pen.circle('#3d2f22', 0, 0, 1.8);
    },
  },
  /** The map shrinks this and makes it see-through. */
  smoke: {
    box: [-7, -7, 7, 7],
    draw(pen) {
      pen.circle('rgb(160,160,160)', 0, 0, 6);
    },
  },
} satisfies Record<string, Sprite>;
