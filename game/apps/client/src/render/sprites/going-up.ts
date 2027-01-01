import { BUILDINGS } from './buildings.ts';
import { FROM_MOCKUP } from './mockup.ts';
import type { Pen } from './pen.ts';
import type { Sprite } from './sprite.ts';
import { TOWNS } from './towns.ts';
import { WORKSHOPS } from './workshops.ts';

const EARTH = '#80684a';
const DOOR = '#3d2a1c';
const POLE = 1.9;

type Draw = (pen: Pen) => void;
type Points = readonly number[];
/** One step adds to the drawing of the one before it. */
interface Plan {
  done: Sprite;
  /** Half the width and height of the trodden ground, and where its middle is. */
  ground: readonly [halfWidth: number, halfHeight: number, x: number, y: number];
  posts: Draw;
  frame: Draw;
  /** What stands beside it and is still empty. */
  beside?: Draw;
  /** Walls and roof grow upward: how far, in two steps. */
  cover: readonly [low: number, high: number];
  /** What lies left of, right of or below this is finished last. */
  within: readonly [left: number, right: number, bottom: number];
  /** Drawn over walls and roof: a fire that nobody has lit yet. */
  over?: Draw;
  /** The wood that is left stays as part of the finished drawing. */
  keepsWood?: boolean;
}

const poles =
  (...lines: readonly Points[]): Draw =>
  (pen) => {
    for (const points of lines) pen.line(pen.t.roof2, POLE, ...points);
  };

/** Logs that wait beside the work, fewer as it goes on. */
function logs(pen: Pen, x: number, y: number, many: number): void {
  const places = [
    [0, 0],
    [1.4, 3.6],
    [2, -3.2],
  ] as const;
  for (const [right, down] of places.slice(0, many)) {
    pen.rect(pen.t.shadow, x + right + 1, y + down + 1, 13, 3.2, 1.4);
    pen.rect(pen.t.roof2, x + right, y + down, 13, 3.2, 1.4);
    pen.circle(pen.t.wall, x + right + 12.4, y + down + 1.6, 1.6);
  }
}

/** What the finished drawing shows left of `to`, or right of `from`. */
const sideOf =
  ({ draw, box }: Sprite, from: number, to: number): Draw =>
  (pen) => {
    pen.c.save();
    const all = new Path2D();
    all.rect(from, box[1], to - from, box[3] - box[1]);
    pen.c.clip(all);
    draw(pen);
    pen.c.restore();
  };

function ground(pen: Pen, [halfWidth, halfHeight, x, y]: Plan['ground']): void {
  pen.c.save();
  pen.c.globalAlpha = 0.34;
  pen.ellipse(EARTH, x, y, halfWidth, halfHeight);
  pen.ellipse(EARTH, x + 1, y + 0.4, halfWidth * 0.8, halfHeight * 0.74);
  pen.c.restore();
}

/** The finished drawing from below up to `top`, with the uneven edge of reeds just laid. */
function partOf({ done, within: [left, right, bottom] }: Plan, top: number): Draw {
  return (pen) => {
    const edge = new Path2D();
    edge.moveTo(left, bottom);
    const teeth = 9;
    for (let i = 0; i <= teeth; i++) {
      edge.lineTo(left + ((right - left) * i) / teeth, top + (i % 2 ? 1.5 : -0.7));
    }
    edge.lineTo(right, bottom);
    edge.closePath();
    pen.c.save();
    pen.c.clip(edge);
    done.draw(pen);
    pen.c.restore();
  };
}

const PLANS = {
  hut: {
    done: FROM_MOCKUP.hut,
    ground: [22, 7, 1, 9],
    posts: FROM_MOCKUP.hutPoles2.draw,
    // The step that is approved since mockup 0.1.
    frame: FROM_MOCKUP.hutPoles3.draw,
    cover: [-3, -14],
    within: [-23, 28, 20],
  },
  storehouse: {
    done: BUILDINGS.storehouse,
    ground: [15, 4.6, 0, 4.6],
    posts: poles([-10, 5, -10, -4], [0, 4, 0, -6], [10, 5, 10, -4]),
    frame: poles(
      [-10, 5, -10, -4, 0, -12.4, 10, -4, 10, 5],
      [-10, -4, 10, -4],
      [0, 4, 0, -12],
      [-5, 5, -5, -8],
      [5, 5, 5, -8],
    ),
    cover: [-3.4, -8],
    within: [-15, 17, 11],
  },
  knappersHut: {
    done: WORKSHOPS.knappersHut,
    ground: [23, 7, 1, 9],
    posts: poles([-15, 10, -14, -9], [16, 10, 15, -9], [-11, 3, -11, -12], [12, 3, 12, -12]),
    frame: poles(
      [-15, 10, -14, -9],
      [16, 10, 15, -9],
      [-20, -5, -11, -22, 13, -22, 21, -5],
      [-20, -5, 21, -5],
      [-4, -22, -7, -5],
      [6, -22, 8, -5],
    ),
    cover: [-10, -16],
    within: [-24, 28, -4.8],
  },
  smokehouse: {
    done: WORKSHOPS.smokehouse,
    ground: [22, 7, 5, 10],
    posts: poles([-11, 10, -4, -14], [11, 10, 4, -14], [0, 12, 0, -14]),
    frame: poles(
      [-12, 10, 2, -38],
      [-5, 12, 1, -36],
      [5, 12, -1, -36],
      [12, 10, -2, -38],
      [-8.6, -4, 8.6, -4],
      [-5, -19, 5, -19],
    ),
    beside: poles([13, 13, 15, -4, 17, 13], [25, 13, 27, -4, 29, 13], [13, -3, 29, -3]),
    cover: [-7, -21],
    within: [-20, 12.8, 20],
    over: (pen) => pen.ellipse(DOOR, 0, 8.4, 3.6, 1.9),
  },
  tannery: {
    done: WORKSHOPS.tannery,
    ground: [26, 7, 1, 10],
    posts: poles([-23, 10, -20, -6], [-10, 11, -10, -12], [4, 10, 1, -6]),
    frame: (pen) => {
      pen.curve(pen.t.roof2, POLE, -23, 10, -21, -12, -8, -22);
      pen.curve(pen.t.roof2, POLE, 4, 10, 2, -12, -12, -22);
      pen.curve(pen.t.roof2, POLE, -16, 11, -16, -8, -10, -20);
      pen.curve(pen.t.roof2, POLE, -3, 11, -3, -8, -10, -20);
      pen.curve(pen.t.roof2, POLE, -21.6, 0, -10, 3, 2.6, 0);
    },
    beside: poles([9, 13, 9, -16], [28, 13, 28, -16], [7, -14, 30, -14], [8, 8, 29, 8]),
    cover: [-2, -10],
    within: [-27, 7.6, 20],
  },
  weaverHut: {
    done: WORKSHOPS.weaverHut,
    ground: [26, 7, 1, 10],
    posts: poles([-15, 10, -15, -4], [-5, 10, -5, -5], [5, 10, 5, -5], [15, 10, 15, -4]),
    frame: (pen) => {
      poles(
        [-15, 10, -15, -4],
        [-5, 10, -5, -4],
        [5, 10, 5, -4],
        [15, 10, 15, -4],
        [-19, -1, 19, -1],
      )(pen);
      pen.curve(pen.t.roof2, POLE, -19, -1, -14, -14, 0, -20);
      pen.curve(pen.t.roof2, POLE, 19, -1, 14, -14, 0, -20);
      pen.curve(pen.t.roof2, POLE, -7, -1, -6, -12, 0, -20);
      pen.curve(pen.t.roof2, POLE, 7, -1, 6, -12, 0, -20);
    },
    // Reeds for walls and roof.
    beside: sideOf(WORKSHOPS.weaverHut, -29, -21),
    cover: [-0.6, -10],
    within: [-21, 21.5, 10],
  },
  charcoalKiln: {
    done: WORKSHOPS.charcoalKiln,
    ground: [24, 7, 1, 11],
    posts: poles([0, 11, 0, -12], [-9, 11, -3, -3], [9, 11, 3, -3]),
    // Wood is stacked on end around a pole, and covered with earth afterwards.
    frame: (pen) => {
      for (const at of [-16, -12, -8, -4, 0, 4, 8, 12, 15]) {
        const foot = 12 - Math.abs(at) * 0.12;
        const top = -13 + Math.abs(at) * 0.28;
        pen.line(pen.t.roof2, 3.6, at, foot, at * 0.3, top);
        pen.line(pen.t.wall, 0.9, at - 0.7, foot - 1, at * 0.3 - 0.5, top + 2);
      }
    },
    beside: sideOf(WORKSHOPS.charcoalKiln, 17, 32),
    cover: [0, -8],
    within: [-22, 17, 20],
    over: (pen) => pen.path(DOOR, 'M-4 12.6Q-4 4.6 0 4.2Q4 4.6 4 12.4Z'),
    keepsWood: true,
  },
} satisfies Record<string, Plan>;

/** From the first day of work to the last, without the finished building. */
function stepsOf(plan: Plan): Sprite[] {
  const { done, posts, frame, beside, cover, over, keepsWood } = plan;
  const [left, top, right, bottom] = done.box;
  const [x, y] = [plan.ground[2] + plan.ground[0] * 0.35, plan.ground[3] + plan.ground[1] * 0.6];
  const box = [
    Math.min(left, plan.ground[2] - plan.ground[0] - 1),
    top - 1,
    Math.max(right, x + 17),
    Math.max(bottom, y + 9),
  ] as const;
  const step = (many: number, ...draws: (Draw | undefined)[]): Sprite => ({
    box,
    draw(pen) {
      ground(pen, plan.ground);
      for (const draw of draws) draw?.(pen);
      logs(pen, x, y, many);
    },
  });
  const stakes: Draw = (pen) => {
    const [wide, high, middle, down] = plan.ground;
    for (const [across, along] of [
      [-0.7, -0.35],
      [0.7, -0.35],
      [-0.7, 0.45],
      [0.62, 0.3],
    ] as const) {
      const [u, v] = [middle + wide * across, down + high * along];
      pen.line(pen.t.roof2, 1.5, u, v, u, v - 4);
    }
  };
  return [
    step(3, stakes),
    step(3, posts),
    step(2, frame),
    step(keepsWood ? 0 : 2, beside, frame, partOf(plan, cover[0]), over),
    step(keepsWood ? 0 : 1, beside, frame, partOf(plan, cover[1]), over),
  ];
}

/** A field is dug, sown and grows. */
const FIELD_STEPS: Sprite[] = [0, 1, 2].map((step) => ({
  box: TOWNS.field.box,
  draw(pen) {
    pen.c.save();
    pen.c.globalAlpha = 0.6;
    pen.rect(EARTH, -19, -13, step === 0 ? 20 : 38, 26, 2);
    pen.c.restore();
    for (let y = -9; y < 12; y += 4.5) {
      pen.line(pen.t.shadow, 1.6, -17, y, step === 0 ? -1 : 17, y);
      if (step < 2) continue;
      for (let x = -15; x < 17; x += 5) pen.line(pen.t.tree2, 1.1, x, y, x + 0.6, y - 2);
    }
  },
}));

type Rising = keyof typeof PLANS;
type Step = 1 | 2 | 3 | 4 | 5;
export type RisingName = `${Rising}:${Step}` | `field:${1 | 2 | 3}`;

/** Every building while it goes up, as in `hut:3`. */
export const GOING_UP = Object.fromEntries(
  Object.entries({
    ...Object.fromEntries(Object.entries(PLANS).map(([name, plan]) => [name, stepsOf(plan)])),
    field: FIELD_STEPS,
  }).flatMap(([name, steps]) => steps.map((sprite, i) => [`${name}:${i + 1}`, sprite])),
) as Record<RisingName, Sprite>;

/** The steps of a building on its way up. Empty where no look for them is approved yet. */
export function stepsOfRising(name: string): RisingName[] {
  if (name !== 'field' && !(name in PLANS)) return [];
  const count = name === 'field' ? FIELD_STEPS.length : 5;
  return Array.from({ length: count }, (_, i) => `${name}:${i + 1}` as RisingName);
}
