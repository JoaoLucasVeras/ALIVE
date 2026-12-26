import type { Pen } from './pen.ts';
import type { Sprite } from './sprite.ts';

/** Light and shade laid over any colour, so both themes work. */
const LIGHT = 'rgba(255,250,205,0.2)';
const SHADE = 'rgba(18,34,30,0.2)';
const DEEP = 'rgba(18,34,30,0.36)';

/** How large the trees beside the camp are. */
export const TREE_IN_CAMP = 1.05;

type Crown = readonly [x: number, y: number, radius: number];
/** A leafy tree: a short trunk and a crown of several rounds, lit from the upper left. */
const leafy = (...crowns: Crown[]): Sprite => ({
  box: [-14, -24, 17, 7],
  draw(pen) {
    pen.ellipse(pen.t.shadow, 3.4, 2, 10.5, 3.8);
    pen.line(pen.t.roof2, 2.2, 0, 2, 0, -5);
    drawCrown(pen, crowns);
  },
});
const BERRY = '#b8433a';
/** A low round bush with berries, for the camp. */
const berryBush: Sprite = {
  box: [-13, -14, 15, 7],
  draw(pen) {
    pen.ellipse(pen.t.shadow, 2.6, 2.6, 10, 3.4);
    drawCrown(pen, [
      [-4.4, -2, 5.2],
      [4.4, -2, 5],
      [0, -6, 6],
    ]);
    const berries = [
      [-5.4, -3.4],
      [-1.2, -8],
      [2.8, -4.4],
      [6, -1.6],
      [-1.6, -1],
      [3.6, -8],
    ] as const;
    for (const [x, y] of berries) pen.circle(BERRY, x, y, 1.15);
  },
};
function drawCrown(pen: Pen, crowns: readonly Crown[]): void {
  for (const [x, y, r] of crowns) pen.circle(pen.t.tree, x, y, r);
  pen.c.save();
  pen.c.beginPath();
  for (const [x, y, r] of crowns) {
    pen.c.moveTo(x + r, y);
    pen.c.arc(x, y, r, 0, 7);
  }
  pen.c.clip();
  for (const [x, y, r] of crowns) pen.circle(SHADE, x + r * 0.5, y + r * 0.62, r * 0.95);
  for (const [x, y, r] of crowns) pen.circle(pen.t.tree2, x - r * 0.28, y - r * 0.32, r * 0.66);
  for (const [x, y, r] of crowns) pen.circle(LIGHT, x - r * 0.42, y - r * 0.5, r * 0.34);
  pen.c.restore();
}
/** A fir: skirts of branches, one above the other. */
const fir = (snow: boolean, tall = 1): Sprite => ({
  box: [-11, -30, 14, 6],
  draw(pen) {
    pen.ellipse(pen.t.shadow, 3, 2, 8.5, 3);
    pen.line(pen.t.roof2, 2, 0, 2, 0, -3);
    const skirts = [
      [-1, 8.4, 10],
      [-8 * tall, 6.8, 9],
      [-14.5 * tall, 5, 9],
    ] as const;
    for (const [y, w, h] of skirts) {
      pen.path(
        pen.t.tree,
        `M${-w} ${y}Q0 ${y + 2.6} ${w} ${y}Q${w * 0.3} ${y - h * 0.5} 0 ${y - h}Q${-w * 0.3} ${y - h * 0.5} ${-w} ${y}Z`,
      );
      pen.path(
        SHADE,
        `M${w * 0.15} ${y + 1.2}Q${w * 0.6} ${y + 1.1} ${w} ${y}Q${w * 0.3} ${y - h * 0.5} 0 ${y - h}Z`,
      );
      const top = snow ? pen.t.snow : pen.t.tree2;
      pen.path(
        top,
        `M${-w * 0.78} ${y - 1}Q${-w * 0.3} ${y - h * 0.5} 0 ${y - h}Q${w * 0.12} ${y - h * 0.6} ${-w * 0.1} ${y - h * 0.34}Q${-w * 0.42} ${y - 1.4} ${-w * 0.78} ${y - 1}Z`,
      );
    }
  },
});
interface Ridge {
  left: [number, number, ...number[]];
  top: [number, number];
  right: number[];
  fold: number[];
  snow: string;
}
/** A mountain with a lit and a shaded face, folds in the rock and a ragged cap of snow. */
const peak = ({ left, top, right, fold, snow }: Ridge): Sprite => ({
  box: [-30, -36, 34, 12],
  draw(pen) {
    pen.path(pen.t.shadow, 'M-22 8Q4 14 32 8Q20 2 4 3Z');
    pen.shape(pen.t.mountain, ...left, ...top, ...right);
    pen.shape(LIGHT, ...left, ...top, ...fold);
    pen.shape(DEEP, ...top, ...right, ...fold);
    pen.path(pen.t.snow, snow);
    pen.c.save();
    pen.c.clip(new Path2D(`M${[...top, ...right, ...fold].join(' ')}Z`));
    pen.path('rgba(70,95,125,0.26)', snow);
    pen.c.restore();
    const foot = left[0];
    pen.line(SHADE, 1.1, foot * 0.55, 4, foot * 0.42, -4, foot * 0.3, -7);
  },
});
/** A round hill with a shaded side and a lit brow. */
const mound = (w: number, h: number, lean: number): Sprite => ({
  box: [-26, -20, 30, 10],
  draw(pen) {
    const shape = `M${-w} 6C${-w * 0.62} 3 ${lean - w * 0.55} ${-h} ${lean} ${-h}C${lean + w * 0.5} ${-h} ${w * 0.7} 2 ${w} 6Q0 10 ${-w} 6Z`;
    pen.path(pen.t.shadow, `M${-w * 0.6} 7Q${w * 0.5} 11 ${w * 1.18} 6Q${w * 0.6} 2 0 2Z`);
    pen.path(pen.t.hills2, shape);
    pen.c.save();
    pen.c.clip(new Path2D(shape));
    pen.path(
      pen.t.hills,
      `M${-w} 8C${-w * 0.7} 2 ${lean - w * 0.6} ${-h - 2} ${lean + 2} ${-h - 2}C${lean - w * 0.05} ${-h * 0.4} ${-w * 0.1} 3 ${-w * 0.2} 9Z`,
    );
    pen.path(
      LIGHT,
      `M${-w} 8C${-w * 0.7} 2 ${lean - w * 0.6} ${-h - 2} ${lean + 2} ${-h - 2}C${lean - w * 0.35} ${-h * 0.5} ${-w * 0.45} 3 ${-w * 0.5} 9Z`,
    );
    pen.path(
      SHADE,
      `M${lean + w * 0.12} ${-h - 1}C${lean + w * 0.2} ${-h * 0.3} ${w * 0.5} 4 ${w * 0.42} 9L${w + 2} 9L${w} -${h}Z`,
    );
    pen.c.restore();
  },
});

/** Trees, bushes, hills and mountains at every zoom, as Lucas chose on 2026-12-25. */
export const WILD = {
  berryBush,
  leafyA: leafy([-4.6, -7, 5.6], [4.8, -7, 5.6], [0, -13, 6.8]),
  leafyB: leafy([-3, -8, 6.4], [4.4, -10, 5.4]),
  leafyC: leafy([0, -10, 7.4], [-6, -6.4, 4.4], [6, -6, 4.2]),
  firA: fir(false),
  firB: fir(false, 0.82),
  snowFir: fir(true),
  peakA: peak({
    left: [-25, 8, -15, -5, -10, -13],
    top: [0, -33],
    right: [7, -19, 13, -12, 29, 8],
    fold: [6, 9, 1, -4, 4, -14],
    snow: 'M0 -33L7 -19L10 -15.6L5.4 -16.8L3.4 -11L-1 -17L-4 -12.6L-7 -16.6L-10.4 -12.4Z',
  }),
  peakB: peak({
    left: [-24, 8, -17, -8, -12, -12, -8, -21],
    top: [-2, -28],
    right: [5, -20, 10, -21, 17, -8, 28, 8],
    fold: [8, 9, 3, 0, 5, -8, 0, -16],
    snow: 'M-2 -28L5 -20L10 -21L13.4 -14.6L9 -16L6 -12L2 -16.4L-2 -12L-5 -16.8L-9.6 -14L-8 -21Z',
  }),
  peakC: peak({
    left: [-20, 8, -11, -9],
    top: [2, -25],
    right: [9, -13, 24, 8],
    fold: [5, 9, -1, -3, 3, -11],
    snow: 'M2 -25L9 -13L4.8 -14.6L2.6 -9.6L-1 -14L-6 -10.4L-8.4 -12.2Z',
  }),
  hillA: mound(22, 13, -2),
  hillB: mound(17, 10, 2),
  hillC: mound(25, 10, -5),
  dune: {
    box: [-20, -9, 22, 7],
    draw(pen) {
      pen.path(SHADE, 'M-18 4Q-6 -7 2 -6Q-1 0 18 4Q4 2 -2 3Q-10 2 -18 4Z');
      pen.curve(LIGHT, 1.2, -17, 3, -7, -7, 2, -6);
    },
  },
} satisfies Record<string, Sprite>;
