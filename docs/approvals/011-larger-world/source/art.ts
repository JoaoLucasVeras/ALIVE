import { BUILDINGS } from '../../../../game/apps/client/src/render/sprites/buildings.ts';
import { FROM_MOCKUP } from '../../../../game/apps/client/src/render/sprites/mockup.ts';
import { NATURE } from '../../../../game/apps/client/src/render/sprites/nature.ts';
import { Pen } from '../../../../game/apps/client/src/render/sprites/pen.ts';
import { PEOPLE } from '../../../../game/apps/client/src/render/sprites/people.ts';
import { TIER_ICONS } from '../../../../game/apps/client/src/render/sprites/settlement-icons.ts';
import type { Sprite } from '../../../../game/apps/client/src/render/sprites/sprite.ts';
import { TOWNS } from '../../../../game/apps/client/src/render/sprites/towns.ts';
import { THEMES, type ThemeName } from '../../../../game/apps/client/src/theme.ts';

/** New colours: two kinds of land, stone, gold, and four more peoples. */
export const MORE = {
  light: { desert: '#ecdcaa', desert2: '#e2cf98', tundra: '#e3eae0', tundra2: '#d6dfd4', gold: '#d9a52b', stone: '#b9b3a8', stone2: '#d3cdc1', civs: ['#3f74c4', '#b8477d', '#9a7416', '#5f6673'] },
  dark: { desert: '#857650', desert2: '#786a45', tundra: '#87928b', tundra2: '#7a857e', gold: '#d9ac45', stone: '#8a857c', stone2: '#a19b90', civs: ['#5b8edb', '#cf6595', '#b8923a', '#8f96a3'] },
};
export const civColours = (name: ThemeName): string[] => {
  const t = THEMES[name];
  return [t.accent, t.rival, t.rival2, ...MORE[name].civs];
};

const DOOR = '#3d2a1c';
const LIGHT = '#f6cf7d';
const GOLD = '#e0b03c';
const W = '#ffffff';
const more = (pen: Pen) => (pen.t.fog === THEMES.dark.fog ? MORE.dark : MORE.light);
const stone = (pen: Pen): string => more(pen).stone;
const stone2 = (pen: Pen): string => more(pen).stone2;

/** A thatched roof seen from its long side, with the hut's straw and lines. */
function thatch(pen: Pen, half: number, eaves: number, ridge: number): void {
  const inset = half * 0.72;
  pen.path(pen.t.field2, `M${-half} ${eaves}Q${-half + 5} ${ridge + 6} ${-inset} ${ridge}L${inset} ${ridge}Q${half - 5} ${ridge + 6} ${half} ${eaves}Z`);
  pen.path(pen.t.shadow, `M${half * 0.35} ${ridge}L${inset} ${ridge}Q${half - 5} ${ridge + 6} ${half} ${eaves}L${half * 0.45} ${eaves}Z`);
  for (let x = -0.8; x < 0.85; x += 0.2) pen.line(pen.t.shadow, 1.1, x * inset, ridge + 4, x * half * 0.95, eaves - 1);
  pen.line(pen.t.roof2, 2, -inset, ridge, inset, ridge);
}
function flag(pen: Pen, x: number, foot: number, top: number, size = 1): void {
  pen.line(pen.t.roof2, 1.3, x, foot, x, top);
  pen.path(pen.t.accent, `M${x + 0.6} ${top}Q${x + 5 * size} ${top - 1.6} ${x + 10 * size} ${top + 1}L${x + 8 * size} ${top + 3.4}L${x + 10 * size} ${top + 6}Q${x + 5 * size} ${top + 4} ${x + 0.6} ${top + 6.4}Z`);
}
function block(pen: Pen, x: number, y: number, w: number, h: number): void {
  pen.rect(stone2(pen), x, y, w, h);
  pen.rect(pen.t.shadow, x + w * 0.62, y, w * 0.38, h);
}
function teeth(pen: Pen, x: number, y: number, w: number, n: number): void {
  const step = w / (n * 2 - 1);
  for (let i = 0; i < n; i++) pen.rect(i < n * 0.62 ? stone2(pen) : stone(pen), x + i * step * 2, y - 3.2, step, 3.6);
}
function cone(pen: Pen, x: number, half: number, eaves: number, top: number): void {
  pen.shape(pen.t.roof, x - half, eaves, x, top, x + half, eaves);
  pen.shape(pen.t.shadow, x, top, x + half, eaves, x + half * 0.2, eaves);
}
/** A narrow lit window. */
function lit(pen: Pen, x: number, y: number): void {
  pen.rect(DOOR, x - 1.7, y - 2.6, 3.4, 5.2, 1.6);
  pen.rect(LIGHT, x - 0.9, y - 1.7, 1.8, 3.6, 0.9);
}
function roundTower(pen: Pen, x: number, top: number, foot: number, roof: number): void {
  block(pen, x - 9, top, 18, foot - top);
  pen.rect(stone(pen), x - 10.6, top - 3, 21.2, 4.6);
  cone(pen, x, 13, top - 2.6, top - roof);
}

export const FRESH = {
  longhouse: {
    box: [-36, -34, 42, 20],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 4, 11, 36, 7);
      pen.rect(pen.t.roof2, -25, -3, 50, 13);
      pen.rect(pen.t.shadow, 8, -3, 17, 13);
      pen.rect(DOOR, -5, -1, 10, 11, 1);
      for (const x of [-17, 14]) pen.rect(DOOR, x, 1, 5, 4, 0.6);
      thatch(pen, 32, 0, -25);
      for (const s of [-1, 1]) pen.line(pen.t.roof2, 2, s * 20, -21, s * 25, -30);
    },
  },
  chiefHall: {
    box: [-50, -52, 56, 30],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 5, 18, 47, 10);
      pen.ellipse(pen.t.plains2, 0, 14, 45, 13);
      pen.ellipse(pen.t.tree2, 0, 11, 43, 11);
      pen.ellipse(pen.t.plains2, 0, 9, 40, 9.5);
      pen.path(pen.t.road, 'M-6 10L6 10L10 25L-10 25Z');
      pen.rect(pen.t.roof2, -30, -9, 60, 17);
      pen.rect(pen.t.shadow, 9, -9, 21, 17);
      for (const x of [-29, -18, 15.6, 26.6]) pen.rect(pen.t.wall, x, -8, 2.4, 16);
      pen.rect(DOOR, -6, -6, 12, 14, 1);
      pen.rect(GOLD, -7.4, -7.4, 14.8, 2);
      thatch(pen, 38, -6, -34);
      for (const s of [-1, 1]) {
        pen.line(pen.t.roof2, 2.4, s * 25, -30, s * 31, -41);
        pen.circle(GOLD, s * 31, -41, 1.8);
      }
      flag(pen, 0, -33, -50, 1.1);
    },
  },
  well: {
    box: [-9, -16, 11, 8],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 2, 4, 8, 3);
      pen.rect(stone(pen), -6, -2, 12, 6, 1.5);
      pen.ellipse(stone2(pen), 0, -2, 6, 2.6);
      pen.ellipse(pen.t.water, 0, -2, 4, 1.6);
      for (const x of [-5, 5]) pen.line(pen.t.roof2, 1.3, x, -1, x, -10);
      cone(pen, 0, 8, -9, -15);
    },
  },
  totem: {
    box: [-7, -26, 9, 6],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 2, 3, 6, 2);
      pen.rect(pen.t.roof2, -2.6, -20, 5.2, 23, 1);
      pen.rect(pen.t.accent, -2.6, -18, 5.2, 4);
      pen.rect(pen.t.field, -2.6, -11, 5.2, 2.6);
      pen.rect(pen.t.accent, -2.6, -5, 5.2, 2.4);
      pen.shape(pen.t.roof2, -6.4, -21, 0, -18.4, 6.4, -21, 3, -24, 0, -21.6, -3, -24);
      pen.rect(pen.t.shadow, 0.6, -20, 2, 23);
    },
  },
  post: {
    box: [-5, -17, 7, 5],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 1.5, 2, 4, 1.4);
      pen.line(pen.t.roof2, 2.2, 0, 2, 0, -13);
      pen.rect(pen.t.accent, -1.6, -13, 3.2, 4.4);
      pen.shape(pen.t.wall, -4, -11, 0, -16, 4, -11, 0, -13);
    },
  },
  stones: {
    box: [-34, -26, 36, 18],
    draw(pen) {
      pen.ellipse(pen.t.plains2, 0, 3, 31, 12);
      const ring = [[-15, -5, 13], [0, -8, 15], [15, -5, 12], [-26, 3, 12], [26, 3, 13], [-16, 11, 11], [16, 11, 12]] as const;
      for (const [x, y, h] of ring) {
        pen.ellipse(pen.t.shadow, x + 2, y + 1, 5, 2);
        pen.path(stone(pen), `M${x - 3.6} ${y}L${x - 2.8} ${y - h + 2}Q${x} ${y - h - 2} ${x + 2.8} ${y - h + 2}L${x + 3.6} ${y}Z`);
        pen.path(pen.t.shadow, `M${x + 0.6} ${y}L${x + 0.8} ${y - h}Q${x + 2.4} ${y - h} ${x + 2.8} ${y - h + 2}L${x + 3.6} ${y}Z`);
      }
    },
  },
  sheep: {
    box: [-6, -6, 6, 4],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 1, 2, 4.4, 1.4);
      pen.line(DOOR, 0.9, -1.8, 0, -1.8, 2.4);
      pen.line(DOOR, 0.9, 1.6, 0, 1.6, 2.4);
      pen.ellipse(pen.t.snow, 0, -1.2, 3.8, 2.6);
      pen.ellipse(DOOR, -3.6, -2, 1.5, 1.2);
    },
  },
  fold: {
    box: [-24, -16, 24, 16],
    draw(pen) {
      pen.ellipse(pen.t.plains2, 0, 2, 20, 10);
      for (let i = 0; i < 20; i++) {
        if (i === 4 || i === 5) continue;
        const a = (i / 20) * 6.283;
        const x = Math.cos(a) * 21;
        const y = 2 + Math.sin(a) * 10.5;
        pen.line(pen.t.roof2, 1.4, x, y, x, y - 6);
      }
    },
  },
  tower: {
    box: [-10, -34, 12, 9],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 3, 5, 8, 3);
      block(pen, -6, -18, 12, 23);
      pen.rect(stone(pen), -7.4, -21, 14.8, 4);
      cone(pen, 0, 9, -20.6, -32);
      lit(pen, 0, -11);
    },
  },
  woodTower: {
    box: [-10, -37, 13, 9],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 3, 5, 9, 3);
      for (const s of [-1, 1]) pen.line(pen.t.roof2, 2, s * 6, 5, s * 4, -16);
      pen.line(pen.t.roof2, 1.2, -6, 3, 4.6, -10);
      pen.line(pen.t.roof2, 1.2, 6, 3, -4.6, -10);
      pen.rect(pen.t.wall, -7, -21, 14, 7);
      pen.rect(pen.t.shadow, 2, -21, 5, 7);
      pen.rect(pen.t.roof2, -8, -15, 16, 2);
      cone(pen, 0, 10, -20, -29);
      flag(pen, 0, -28, -35, 0.7);
    },
  },
  gate: {
    box: [-20, -37, 24, 10],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 3, 5, 18, 3.6);
      block(pen, -8, -15, 16, 20);
      pen.path(DOOR, 'M-5 5L-5 -4Q0 -10 5 -4L5 5Z');
      teeth(pen, -8, -15, 16, 4);
      for (const x of [-12, 12]) {
        block(pen, x - 5, -20, 10, 25);
        teeth(pen, x - 5, -20, 10, 3);
        lit(pen, x, -12);
        flag(pen, x, -20, -34, 0.9);
      }
    },
  },
  fort: {
    box: [-24, -42, 28, 14],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 4, 9, 23, 5);
      block(pen, -6, -24, 12, 16);
      teeth(pen, -6, -24, 12, 3);
      lit(pen, 0, -16);
      flag(pen, 0, -26, -40, 1.1);
      block(pen, -18, -9, 36, 18);
      teeth(pen, -18, -9, 36, 7);
      pen.path(DOOR, 'M-4 9L-4 2Q0 -3 4 2L4 9Z');
      for (const x of [-17, 17]) {
        block(pen, x - 5, -17, 10, 26);
        teeth(pen, x - 5, -17, 10, 3);
      }
    },
  },
  castle: {
    box: [-60, -108, 68, 28],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 6, 19, 58, 9);
      for (const x of [-26, 26]) {
        roundTower(pen, x, -48, 2, 24);
        lit(pen, x, -38);
        lit(pen, x, -22);
      }
      block(pen, -7, -78, 14, 22);
      pen.rect(stone(pen), -8.6, -81, 17.2, 4.6);
      cone(pen, 0, 11, -80.6, -96);
      lit(pen, 0, -69);
      block(pen, -19, -58, 38, 62);
      teeth(pen, -19, -58, 38, 7);
      for (const y of [-46, -31]) for (const x of [-11, 0, 11]) lit(pen, x, y);
      pen.shape(pen.t.accent, -4.6, -25, 4.6, -25, 4.6, -12, 0, -8, -4.6, -12);
      pen.circle(GOLD, 0, -18, 2.6);
      block(pen, -48, -6, 96, 24);
      teeth(pen, -48, -6, 96, 17);
      pen.path(DOOR, 'M-9 18L-9 6Q0 -4 9 6L9 18Z');
      for (const x of [-5, 0, 5]) pen.line(pen.t.roof2, 1, x, 18, x, 4);
      pen.line(pen.t.roof2, 1, -8, 11, 8, 11);
      for (const x of [-46, 46]) {
        roundTower(pen, x, -26, 19, 20);
        lit(pen, x, -14);
        lit(pen, x, 2);
        flag(pen, x, -45, -57, 1);
      }
      flag(pen, 0, -95, -106, 1.2);
    },
  },
  dome: {
    box: [-40, -80, 46, 22],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 5, 14, 38, 7);
      pen.rect(stone(pen), -36, 9, 72, 5);
      pen.rect(stone2(pen), -33, 5, 66, 5);
      pen.rect(pen.t.wall, -30, -17, 60, 23);
      pen.rect(pen.t.shadow, 9, -17, 21, 23);
      for (const x of [-27, -19, -11, 8, 16, 24]) {
        pen.rect(pen.t.snow, x, -14, 3.6, 19);
        pen.rect(pen.t.shadow, x + 2.2, -14, 1.4, 19);
      }
      pen.path(DOOR, 'M-5 5L-5 -5Q0 -12 5 -5L5 5Z');
      pen.rect(pen.t.snow, -32, -20, 64, 4.4);
      pen.rect(pen.t.wall, -19, -36, 38, 16);
      pen.rect(pen.t.shadow, 5, -36, 14, 16);
      for (const x of [-14, -7, 0, 7, 14]) lit(pen, x, -31);
      pen.shape(pen.t.snow, -15, -19, 0, -27, 15, -19);
      pen.circle(GOLD, 0, -21.8, 1.9);
      pen.path(GOLD, 'M-21 -36Q-20 -62 0 -64Q20 -62 21 -36Z');
      pen.path(pen.t.shadow, 'M4 -36Q9 -56 0 -64Q20 -62 21 -36Z');
      for (const x of [-12, -4]) pen.curve('rgba(255,255,255,.35)', 1.4, x, -38, x * 0.9, -56, -1, -63);
      pen.rect(pen.t.wall, -3, -70, 6, 7);
      cone(pen, 0, 4.4, -69.6, -78);
    },
  },
  school: {
    box: [-26, -36, 32, 20],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 4, 11, 26, 5.6);
      pen.rect(pen.t.wall, -21, -8, 42, 18);
      pen.rect(pen.t.shadow, 6, -8, 15, 18);
      pen.rect(stone(pen), -21, 7, 42, 3);
      for (const x of [-15, -8, 8, 15]) {
        pen.path(DOOR, `M${x - 2.4} 5L${x - 2.4} -1Q${x} -5 ${x + 2.4} -1L${x + 2.4} 5Z`);
        pen.path(LIGHT, `M${x - 1.4} 4L${x - 1.4} -0.4Q${x} -3.2 ${x + 1.4} -0.4L${x + 1.4} 4Z`);
      }
      pen.path(DOOR, 'M-4 10L-4 1Q0 -4 4 1L4 10Z');
      pen.shape(pen.t.roof, -25, -6, -20, -19, 20, -19, 25, -6);
      pen.shape(pen.t.shadow, 7, -6, 7, -19, 20, -19, 25, -6);
      pen.rect(pen.t.wall, -5, -27, 10, 9);
      cone(pen, 0, 7.4, -26, -34);
      pen.circle(GOLD, 0, -22.4, 2);
    },
  },
  statue: {
    box: [-9, -28, 11, 8],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 2, 4, 9, 3);
      block(pen, -6, -6, 12, 10);
      pen.rect(stone2(pen), -7.4, -8, 14.8, 2.6);
      pen.path(GOLD, 'M-3.4 -8Q-3 -17 0 -18Q3 -17 3.4 -8Z');
      pen.circle(GOLD, 0, -20, 2.4);
      pen.line(GOLD, 1.6, 2, -15, 6, -23);
    },
  },
  ship: {
    box: [-20, -34, 24, 14],
    draw(pen) {
      pen.curve(pen.t.water2, 1.8, -17, 7, 0, 13, 19, 7);
      pen.line(pen.t.roof2, 1.5, -6, 2, -6, -26);
      pen.line(pen.t.roof2, 1.5, 6, 2, 6, -32);
      pen.path(pen.t.snow, 'M-15 -5Q-5 -8 -7 -24Q-14 -22 -15 -5Z');
      pen.path(pen.t.snow, 'M-2 -4Q9 -8 6 -30Q17 -22 16 -4Z');
      pen.path(pen.t.accent, 'M3 -14Q12 -16 14.4 -14L15.6 -9.6Q9 -11 2 -9Z');
      pen.shape(pen.t.roof2, -16, 0, 17, -2, 12, 8, -11, 8);
      pen.line(pen.t.field2, 1.2, -14, 2.4, 14.6, 1);
    },
  },
  snowTree: {
    box: [-9, -10, 13, 11],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 3.2, 5.6, 8, 4);
      pen.circle(pen.t.tree, 0, 0, 8);
      pen.circle(pen.t.tree2, -2.4, -2.4, 4.4);
      pen.path(pen.t.snow, 'M-7.4 -3Q-5 -9 0 -8.6Q6 -8 7.4 -2Q3 -4.6 1 -2Q-2 -5 -7.4 -3Z');
    },
  },
  palm: {
    box: [-10, -22, 13, 5],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 3, 2, 7, 2.4);
      pen.curve(pen.t.roof2, 1.9, 0, 2, -1, -6, 2, -13);
      const leaves = [[-8, -11], [-6, -17], [1, -20], [9, -16], [10, -10]] as const;
      for (const [x, y] of leaves) pen.curve(pen.t.tree2, 2.2, 2, -13, (x + 2) / 2, y - 3, x, y);
    },
  },
} satisfies Record<string, Sprite>;

/** The badge of each stage, in the people's own colour. */
const badge = (draw: (pen: Pen) => void): Sprite => ({
  box: [-13, -13, 13, 13],
  draw(pen) {
    pen.circle(pen.t.labelHalo, 0, 0, 12.4);
    pen.circle(pen.t.accent, 0, 0, 11);
    draw(pen);
  },
});
export const STAGE_ICONS = {
  stage0: badge((pen) => {
    pen.path(W, 'M-4.6 2Q-5.4 -3 0 -8Q5.4 -3 4.6 2Q3 5 0 5Q-3 5 -4.6 2Z');
    pen.path(pen.t.accent, 'M-1.9 2.4Q-1.9 -0.6 0 -2.6Q1.9 -0.6 1.9 2.4Q0 4.4 -1.9 2.4Z');
    pen.line(W, 1.7, -5.4, 7.4, 5.4, 7.4);
  }),
  stage1: badge((pen) => {
    pen.rect(W, -2, -6, 4, 13, 0.8);
    pen.shape(W, -7, -7, 0, -3.4, 7, -7, 3.4, -8.4, 0, -6.4, -3.4, -8.4);
    pen.rect(pen.t.accent, -2, -1.4, 4, 1.8);
    pen.rect(pen.t.accent, -2, 2.6, 4, 1.8);
  }),
  stage2: badge((pen) => {
    pen.shape(W, -8, 0.4, -4.6, -6, 4.6, -6, 8, 0.4);
    pen.rect(W, -6, 1, 12, 5);
    pen.rect(pen.t.accent, -1.6, 1.8, 3.2, 4.2);
    pen.line(W, 1.3, -4.6, -6, -6.6, -8.6);
    pen.line(W, 1.3, 4.6, -6, 6.6, -8.6);
  }),
  stage3: badge((pen) => {
    pen.shape(W, -7, 4, -7.6, -4.6, -3.4, -1, 0, -7, 3.4, -1, 7.6, -4.6, 7, 4);
    pen.rect(W, -7, 5, 14, 2, 0.6);
  }),
  stage4: badge((pen) => {
    pen.shape(W, -4.8, 1.2, -5.2, -4.4, -2.4, -2, 0, -6.4, 2.4, -2, 5.2, -4.4, 4.8, 1.2);
    pen.rect(W, -4.8, 2, 9.6, 1.6);
    pen.curve(W, 1.7, -8.4, -2, -8.6, 6, -1, 8);
    pen.curve(W, 1.7, 8.4, -2, 8.6, 6, 1, 8);
  }),
} satisfies Record<string, Sprite>;

const ALL: Record<string, Sprite> = { ...NATURE, ...BUILDINGS, ...TOWNS, ...FRESH, ...FROM_MOCKUP, ...PEOPLE, ...STAGE_ICONS };
for (const [name, sprite] of Object.entries(TIER_ICONS)) ALL[`tier:${name}`] = sprite;

interface Picture {
  box: Sprite['box'];
  levels: HTMLCanvasElement[];
}
let theme: ThemeName = 'light';
let made = new Map<string, Picture>();
export function useTheme(name: ThemeName): void {
  theme = name;
  made = new Map();
}
/** Pixels per map unit. Each drawing is made in three sizes, so it stays smooth from far away. */
const SHARP = [5, 1.7, 0.6];

/** `name` may end in @ and the number of a people, for things that carry its colour. */
export function picture(name: string): Picture {
  const old = made.get(name);
  if (old) return old;
  const [base = '', who] = name.split('@');
  const sprite = ALL[base];
  if (!sprite) throw new Error(`No drawing called ${base}`);
  const colours = who === undefined ? THEMES[theme] : { ...THEMES[theme], accent: civColours(theme)[+who]! };
  const [l, t, r, b] = sprite.box;
  const levels = SHARP.map((s) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil((r - l) * s);
    canvas.height = Math.ceil((b - t) * s);
    const c = canvas.getContext('2d')!;
    c.setTransform(s, 0, 0, s, -l * s, -t * s);
    sprite.draw(new Pen(c, colours));
    return canvas;
  });
  const fresh = { box: sprite.box, levels };
  made.set(name, fresh);
  return fresh;
}

/** Draws a picture at a place. `zoom` is how many pixels one map unit takes. */
export function put(c: CanvasRenderingContext2D, name: string, x: number, y: number, size: number, zoom: number, tall = 1): void {
  const { box, levels } = picture(name);
  const [l, t, r, b] = box;
  const need = zoom * size;
  const level = levels[need > 1.7 ? 0 : need > 0.6 ? 1 : 2]!;
  c.drawImage(level, x + l * size, y + t * size * tall, (r - l) * size, (b - t) * size * tall);
}
