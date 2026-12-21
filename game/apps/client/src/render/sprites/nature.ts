import type { Sprite } from './sprite.ts';

type Crown = readonly [x: number, y: number, radius: number];

/** The mockup's tree with more than one round crown. */
function tree(...crowns: Crown[]): Sprite {
  return {
    box: [-12, -14, 14, 12],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 3.2, 5.6, 8, 4);
      for (const [x, y, radius] of crowns) pen.circle(pen.t.tree, x, y, radius);
      for (const [x, y, radius] of crowns) {
        pen.circle(pen.t.tree2, x - radius * 0.3, y - radius * 0.3, radius * 0.55);
      }
    },
  };
}

/** Not in the mockup, and not on the map yet. */
export const NATURE = {
  treeTall: tree([0, 2, 7], [0, -5, 5.4]),
  treeWide: tree([-3.6, 1, 6], [4, 1.4, 5.4]),
  treeFull: tree([-3.6, 2, 5.6], [3.8, 2, 5.4], [0, -3.6, 5.8]),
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
} satisfies Record<string, Sprite>;
