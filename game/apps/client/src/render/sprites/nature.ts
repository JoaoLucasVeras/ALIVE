import type { Sprite } from './sprite.ts';

/** From mockup 0.2. */
export const NATURE = {
  reeds: {
    box: [-9, -15, 9, 5],
    draw(pen) {
      pen.ellipse(pen.t.water, 0, 1, 8, 2.6);
      const stems = [
        [-4, -2, 9],
        [-1, 0, 12],
        [2, 1, 10],
        [5, 2.6, 8],
      ] as const;
      for (const [x, lean, height] of stems) {
        pen.line(pen.t.tree, 1.1, x, 1, x + lean, -height);
        pen.line(pen.t.roof2, 2, x + lean, -height, x + lean * 0.8, -height + 3);
      }
    },
  },
  palm: {
    box: [-10, -22, 13, 5],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 3, 2, 7, 2.4);
      pen.curve(pen.t.roof2, 1.9, 0, 2, -1, -6, 2, -13);
      const leaves = [
        [-8, -11],
        [-6, -17],
        [1, -20],
        [9, -16],
        [10, -10],
      ] as const;
      for (const [x, y] of leaves) {
        pen.curve(pen.t.tree2, 2.2, 2, -13, (x + 2) / 2, y - 3, x, y);
      }
    },
  },
} satisfies Record<string, Sprite>;
