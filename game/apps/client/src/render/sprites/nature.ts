import type { Pen } from './pen.ts';
import type { Sprite } from './sprite.ts';

/** Leaves as circles: x, y, radius and whether it is in the light. */
type Leaf = readonly [x: number, y: number, radius: number, lit?: boolean];

/** Trees are drawn with a radius of 8 and shrunk on the map. */
function tree(...leaves: Leaf[]): Sprite {
  return {
    box: [-12, -14, 14, 12],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 3.2, 5.6, 8, 4);
      for (const [x, y, radius, lit] of leaves) {
        pen.circle(lit ? pen.t.tree2 : pen.t.tree, x, y, radius);
      }
    },
  };
}

function peak(pen: Pen, x: number, y: number, size: number, snow: boolean): void {
  const top = y - size * (snow ? 1 : 0.55);
  const foot = y + size * 0.5;
  pen.shape(snow ? pen.t.mountain : pen.t.hills2, x - size, foot, x, top, x + size, foot);
  pen.shape(pen.t.shadow, x, top, x + size, foot, x + size * 0.2, foot);
  if (!snow) return;
  // Lifts the sunny side off the ground, which has the same colour.
  pen.shape('rgba(255,255,255,0.16)', x - size, foot, x, top, x + size * 0.2, foot);
  const line = y - size * 0.45;
  pen.shape(pen.t.snow, x - size * 0.28, line, x, top, x + size * 0.28, line, x, line + size * 0.1);
}

export const NATURE = {
  tree1: tree([0, 0, 8], [-2.4, -2.4, 4.4, true]),
  tree2: tree([0, 1, 7.4], [1, -4, 5.6], [-1.6, -4.6, 3.6, true]),
  tree3: tree([-3, 1, 5.8], [3.4, 0.6, 5.6], [0, -4, 5.6], [-1.6, -4.8, 3.2, true]),
  tree4: {
    box: [-11, -18, 13, 10],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 3, 5, 7, 3.4);
      pen.shape(pen.t.tree, -7, 5, 0, -8, 7, 5);
      pen.shape(pen.t.tree, -5.4, -1.4, 0, -14, 5.4, -1.4);
      pen.shape(pen.t.tree2, -4.6, -2, 0, -14, 0, -2);
    },
  },
  hills: {
    box: [-40, -14, 42, 20],
    draw(pen) {
      peak(pen, -20, 7, 13, false);
      peak(pen, 22, 8, 14, false);
      peak(pen, 1, 10, 16, false);
    },
  },
  mountains: {
    box: [-46, -28, 46, 22],
    draw(pen) {
      peak(pen, -20, 4, 20, true);
      peak(pen, 21, 5, 19, true);
      peak(pen, 1, 5, 25, true);
    },
  },
  waves: {
    box: [-24, -16, 24, 16],
    draw(pen) {
      const places = [
        [-20, -10],
        [-3, 2],
        [11, 12],
      ] as const;
      for (const [x, y] of places) pen.curve(pen.t.water2, 1.4, x, y, x + 5, y - 4, x + 10, y);
    },
  },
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
  grass: {
    box: [-4, -7, 4, 2],
    draw(pen) {
      pen.line(pen.t.plains2, 1, -1.5, -4, 0, 0, 1.5, -4);
    },
  },
  smoke: {
    box: [-4, -20, 12, 4],
    draw(pen) {
      pen.circle('rgba(160,160,160,0.34)', 0, 0, 2.2);
      pen.circle('rgba(160,160,160,0.24)', 2, -6, 3.4);
      pen.circle('rgba(160,160,160,0.14)', 5, -13, 4.8);
    },
  },
} satisfies Record<string, Sprite>;
