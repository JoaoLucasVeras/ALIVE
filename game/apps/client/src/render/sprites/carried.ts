import type { Pen } from './pen.ts';
import type { Sprite } from './sprite.ts';

const WOOD = '#6b4a30';
const FLINT = '#566068';
const FLAKE = '#cfd6d6';
const STONE = '#a9a49a';
const STONE2 = '#cbc6bb';
const CLAY = '#a9603f';
const CLAY2 = '#c27a55';
const FISH = '#7f9bab';
const FISH2 = '#c5d5dc';
const HIDE = '#a06a45';
const BERRY = '#b8433a';
const REED = '#7f9a4c';
const SEAM = 'rgba(18,34,30,0.25)';

function sheaf(pen: Pen, ink: string, lines: string): void {
  pen.shape(ink, -2, 5, -0.9, 0.6, -3.4, -5.4, 3.4, -5.4, 0.9, 0.6, 2, 5);
  for (const x of [-2.2, 0, 2.2]) pen.line(lines, 0.7, x * 0.3, 0.4, x, -5.2);
  pen.line(WOOD, 1, -1, 0.8, 1, 0.8);
}

/** What people hold at work. 0,0 is the hand. Approved by Lucas on 2026-12-31, as are the loads. */
export const TOOLS = {
  axe: {
    box: [-3, -11, 7, 4],
    draw(pen) {
      pen.line(WOOD, 1.3, 0, 2, 0, -7);
      pen.shape(FLINT, -0.6, -8, 4, -8.6, 4.6, -5, -0.6, -5.4);
      pen.shape(FLAKE, 3, -8.5, 4, -8.6, 4.6, -5, 3.4, -5.1);
    },
  },
  spear: {
    box: [-3, -17, 3, 8],
    draw(pen) {
      pen.line(WOOD, 1.1, 0, 6, 0, -11);
      pen.shape(FLINT, -1.5, -11, 0, -15, 1.5, -11);
    },
  },
  hammer: {
    box: [-5, -10, 5, 4],
    draw(pen) {
      pen.line(WOOD, 1.3, 0, 2, 0, -5.4);
      pen.ellipse(STONE, 0, -6.4, 3.2, 2);
      pen.ellipse(STONE2, -0.5, -6.9, 1.9, 0.9);
    },
  },
  stick: {
    box: [-3, -8, 3, 10],
    draw(pen) {
      pen.line(WOOD, 1.3, 0, -6, 0, 6);
      pen.shape(FLINT, -1.2, 5, 0, 8.4, 1.2, 5);
    },
  },
  sickle: {
    box: [-2, -9, 8, 4],
    draw(pen) {
      pen.line(WOOD, 1.3, 0, 2, 0, -2);
      pen.curve(FLINT, 1.5, 0, -2, 1, -7, 5.4, -6.4);
    },
  },
  net: {
    box: [-5, -15, 5, 5],
    draw(pen) {
      pen.line(WOOD, 1.1, 0, 3, 0, -6);
      pen.ring(WOOD, 1, 0, -9, 3.4);
      pen.line(FLAKE, 0.5, -3, -10, 3, -8);
      pen.line(FLAKE, 0.5, -3, -8, 3, -10);
      pen.line(FLAKE, 0.5, 0, -12, 0, -6);
    },
  },
} satisfies Record<string, Sprite>;

/** What people carry home, or from place to place. 0,0 is the middle. */
export const LOADS = {
  berries: {
    box: [-6, -5, 6, 5],
    draw(pen) {
      pen.shape(pen.t.field2, -4.2, -1.6, 4.2, -1.6, 3, 3, -3, 3);
      pen.line(SEAM, 0.7, -3.6, 0.6, 3.6, 0.6);
      pen.ellipse(BERRY, 0, -1.8, 3.8, 1.7);
    },
  },
  grain: {
    box: [-5, -7, 5, 7],
    draw: (pen) => sheaf(pen, pen.t.field, pen.t.field2),
  },
  reedBundle: {
    box: [-5, -7, 5, 7],
    draw: (pen) => sheaf(pen, REED, pen.t.tree),
  },
  logs: {
    box: [-10, -5, 10, 5],
    draw(pen) {
      for (const [x, y] of [
        [0, 1.6],
        [0.6, -1.4],
      ] as const) {
        pen.line(WOOD, 2.6, x - 7, y, x + 6, y);
        pen.circle(pen.t.wall, x + 6.4, y, 1.1);
      }
    },
  },
  game: {
    box: [-9, -6, 12, 8],
    draw(pen) {
      pen.path(HIDE, 'M-6.4 1Q-5.4 -3.4 0 -3Q5 -3.4 6 0Q3 3.2 -2 2.8Q-5 3.2 -6.4 1Z');
      pen.circle(HIDE, 6.6, 1.4, 1.9);
      pen.line(HIDE, 1.2, -4.6, 2, -5.4, 6);
      pen.line(HIDE, 1.2, 3, 2, 2.6, 6);
      pen.path(pen.t.wall, 'M-4 2.6Q0 1 4 2.4Q0 3.6 -4 2.6Z');
      pen.line(pen.t.wall, 0.8, 7.4, 0, 9, -2.6);
    },
  },
  fish: {
    box: [-9, -5, 9, 7],
    draw(pen) {
      pen.line(WOOD, 1, -7, -3, 7, -3);
      for (const x of [-4.4, 0, 4.4]) {
        pen.ellipse(FISH, x, 0.8, 1.6, 3.3);
        pen.ellipse(FISH2, x - 0.4, 0.6, 0.7, 2.3);
        pen.shape(FISH, x - 1.7, 5.4, x, 3, x + 1.7, 5.4);
      }
    },
  },
  stoneLump: {
    box: [-6, -5, 6, 5],
    draw(pen) {
      pen.shape(STONE, -4, 2.4, -3.6, -1.6, -0.6, -3.4, 3, -2.4, 4, 1.4, 2, 3);
      pen.shape(STONE2, -3.6, -1.6, -0.6, -3.4, 3, -2.4, 0, -0.6);
    },
  },
  clay: {
    box: [-6, -5, 6, 5],
    draw(pen) {
      pen.shape(pen.t.field2, -4, -0.6, 4, -0.6, 2.8, 3.2, -2.8, 3.2);
      pen.ellipse(CLAY, 0, -1.2, 3.8, 2.2);
      pen.ellipse(CLAY2, -0.8, -1.8, 2, 1);
    },
  },
  bundle: {
    box: [-6, -7, 6, 7],
    draw(pen) {
      pen.rect(pen.t.wall, -3.6, -4.6, 7.2, 9.2, 2.6);
      pen.rect('rgba(18,34,30,0.14)', 0.8, -4.6, 2.8, 9.2, 2.2);
      for (const y of [-1.4, 1.8]) pen.line(WOOD, 0.9, -3.6, y, 3.6, y);
    },
  },
  wovenBasket: {
    box: [-6, -8, 6, 7],
    draw(pen) {
      pen.shape(pen.t.field2, -4.4, -4, 4.4, -4, 3.2, 4.6, -3.2, 4.6);
      for (const y of [-1.4, 1.4]) pen.line(SEAM, 0.7, -3.8, y, 3.8, y);
      pen.ellipse(pen.t.field, 0, -4.2, 4.4, 1.9);
    },
  },
  hide: {
    box: [-6, -6, 6, 5],
    draw(pen) {
      pen.shape(HIDE, -4, -3, 0, -4, 4, -3, 3, 3.4, 0, 2.4, -3, 3.4);
      pen.line(SEAM, 0.8, 0, -3, 0, 2);
    },
  },
} satisfies Record<string, Sprite>;
export type Tool = keyof typeof TOOLS;
export type Load = keyof typeof LOADS;
