import type { Pen } from './pen.ts';
import type { Sprite } from './sprite.ts';

/** Icons fill a square of 20 by 20 around 0,0. */
export const icon = (draw: (pen: Pen) => void): Sprite => ({ box: [-11, -11, 11, 11], draw });

const DARK = '#3d2f22';
const WOOD = '#7a5638';

const ore = (vein: string, rock = '#8f8a82'): Sprite =>
  icon((pen) => {
    pen.shape(rock, -9, 6, -7, -3, -1, -8, 6, -5, 9, 3, 6, 8, -5, 8);
    pen.shape(pen.t.shadow, 6, -5, 9, 3, 6, 8, 0, 8, 3, 1);
    const veins = [
      [-3.6, -1.6, 2.8],
      [3.4, -1.4, 2.2],
      [0, 4.2, 2.6],
    ] as const;
    for (const [x, y, size] of veins) {
      pen.shape(vein, x - size, y, x, y - size, x + size, y, x, y + size);
    }
  });

const bunch = (ink: string, shine: string): Sprite =>
  icon((pen) => {
    pen.curve(pen.t.tree, 1.6, 0, -9, 1, -6, 0, -4);
    pen.ellipse(pen.t.tree2, 4, -7, 4, 2, -0.4);
    const fruit = [
      [-5, -2],
      [0, -3],
      [5, -2],
      [-2.6, 2],
      [2.6, 2],
      [0, 6.2],
    ] as const;
    for (const [x, y] of fruit) {
      pen.circle(ink, x, y, 3);
      pen.circle(shine, x - 0.9, y - 1, 0.9);
    }
  });

const ears = (ink: string, ...stalks: number[]): Sprite =>
  icon((pen) => {
    for (const x of stalks) {
      pen.line(pen.t.field2, 1.2, x * 0.5, 9, x, -4);
      for (let y = -6; y <= 3; y += 3) {
        pen.ellipse(ink, x - 1.7, y, 1.3, 2.1, -0.5);
        pen.ellipse(ink, x + 1.7, y, 1.3, 2.1, 0.5);
      }
      pen.ellipse(ink, x, -8, 1.2, 2);
    }
  });

export const RESOURCE_ICONS = {
  wood: icon((pen) => {
    const logs = [
      [-4.4, 4],
      [4.4, 4],
      [0, -3.6],
    ] as const;
    for (const [x, y] of logs) {
      pen.circle('#8a5f3c', x, y, 4.6);
      pen.circle('#dcb685', x, y, 3.2);
      pen.ring('#b98c5c', 0.8, x, y, 1.6);
    }
  }),
  stone: icon((pen) => {
    pen.shape('#a09b92', -9, 7, -8, 0, -3, -4, 2, -1, 3, 7);
    pen.shape('#b9b4aa', -1, 7, 0, -4, 5, -7, 9, -1, 9, 7);
    pen.shape(pen.t.shadow, 5, -7, 9, -1, 9, 7, 6, 7);
  }),
  clay: icon((pen) => {
    pen.ellipse('#b4704b', 0, 5, 9, 4);
    pen.ellipse('#c98560', 0, 1.6, 7, 4);
    pen.ellipse('#d99b76', 0, -2, 4.6, 3);
  }),
  reeds: icon((pen) => {
    for (const x of [-5, -1.7, 1.7, 5]) {
      pen.line(pen.t.tree2, 1.6, x * 0.7, 9, x, -5);
      pen.line(pen.t.roof2, 2.8, x, -5, x * 1.06, -8.6);
    }
    pen.line(pen.t.field2, 1.8, -4.4, 3, 4.4, 3);
  }),
  hides: icon((pen) => {
    const hide = [-8, -8, -3, -6, 3, -6, 8, -8, 6, 0, 8, 8, 2, 6, 0, 9, -2, 6, -8, 8, -6, 0];
    pen.shape('#b07d52', ...hide);
    pen.ellipse('#c99a6e', 0, 0, 3.4, 5);
  }),
  sand: icon((pen) => {
    pen.shape('#e2cb8e', -10, 7, -2, -5, 2, -5, 10, 7);
    pen.shape('#cdb274', 2, -5, 10, 7, 3, 7);
    pen.circle('#b79b5e', -4, 4, 0.8);
    pen.circle('#b79b5e', 0, 1, 0.8);
    pen.circle('#b79b5e', -1, 5, 0.8);
  }),
  dyePlants: icon((pen) => {
    pen.line(pen.t.tree, 1.5, 0, 9, 0, -2);
    pen.ellipse(pen.t.tree2, -3.4, 5, 3.4, 1.7, 0.5);
    for (let i = 0; i < 5; i++) {
      const angle = (i * Math.PI * 2) / 5 - Math.PI / 2;
      pen.circle(pen.t.rival2, Math.cos(angle) * 4, -4 + Math.sin(angle) * 4, 2.8);
    }
    pen.circle(pen.t.field, 0, -4, 2.2);
  }),
  berries: bunch('#b8324a', '#e5798a'),
  game: icon((pen) => {
    for (const side of [-1, 1]) {
      pen.line(WOOD, 1.5, side * 2, -3, side * 5, -6, side * 5, -9.6);
      pen.line(WOOD, 1.5, side * 5, -6, side * 8.6, -8);
      pen.ellipse('#a8744a', side * 5.4, -1.6, 3, 1.4, side * 0.3);
    }
    pen.shape('#a8744a', -4, -3, 4, -3, 2.4, 7, -2.4, 7);
    pen.ellipse('#d4a77c', 0, 7, 2.6, 2);
    pen.circle(DARK, 0, 6.6, 1);
    pen.circle(DARK, -2, 0.6, 0.7);
    pen.circle(DARK, 2, 0.6, 0.7);
  }),
  wildGrain: ears('#b9a24a', 0),
  olives: icon((pen) => {
    pen.curve(pen.t.tree, 1.4, -8, -8, 0, -6, 7, 2);
    pen.ellipse(pen.t.tree2, -3, -8.6, 3.4, 1.3, 0.2);
    pen.ellipse(pen.t.tree2, 3, -6, 3.4, 1.3, 0.6);
    pen.ellipse(pen.t.tree2, 7.4, -2, 3, 1.3, 1);
    pen.ellipse('#74803a', -4, 1, 3, 4);
    pen.ellipse('#5d6a2c', 2.6, 4.4, 3, 4);
  }),
  grapes: bunch('#75478f', '#a982c0'),
  fish: icon((pen) => {
    pen.shape('#5f8fae', 4, 0, 10, -5, 10, 5);
    pen.ellipse('#7fb0cd', -2, 0, 8, 4.8);
    pen.curve('#5f8fae', 1, -4.4, -3.6, -2.4, 0, -4.4, 3.6);
    pen.circle(DARK, -6.4, -1, 0.9);
  }),
  grain: ears('#e0b23f', -5, 0, 5),
  copperOre: ore('#d9894a'),
  tinOre: ore('#dfe7ea', '#8a9499'),
  gold: ore('#f0c63e'),
  ironOre: ore('#c9795f', '#7d5a50'),
  meat: icon((pen) => {
    pen.line('#efe6d6', 2.6, 3, 3, 8, 8);
    pen.circle('#efe6d6', 8.4, 6.4, 1.6);
    pen.circle('#efe6d6', 6.6, 8.4, 1.6);
    pen.ellipse('#a8443a', -2, -2, 7.4, 6, 0.7);
    pen.ellipse('#cf7064', -3.4, -3.4, 3.8, 2.8, 0.7);
  }),
  milk: icon((pen) => {
    pen.ring('#b08f62', 1.4, 6, 1, 3);
    pen.rect('#c9a06c', -5.6, -4, 11.2, 13, 3);
    pen.rect('#c9a06c', -3.4, -9, 6.8, 6, 1.4);
    pen.ellipse('#fbf7ec', 0, -8.4, 3.2, 1.4);
    pen.rect('#fbf7ec', -5.6, 1, 11.2, 3);
  }),
  wool: icon((pen) => {
    const curls = [
      [-4.6, -2],
      [0, -4.4],
      [4.6, -2],
      [-3.6, 3],
      [3.6, 3],
      [0, 0],
    ] as const;
    for (const [x, y] of curls) {
      pen.circle('#c9c2b2', x, y + 0.7, 4);
      pen.circle('#f3efe5', x, y, 3.6);
    }
  }),
  salt: icon((pen) => {
    pen.shape('#cfd9dd', -8, -3, 0, -8, 8, -3, 8, 5, 0, 9, -8, 5);
    pen.shape('#f7fafb', -8, -3, 0, -8, 8, -3, 0, 1);
    pen.shape('#a9bac1', 0, 1, 8, -3, 8, 5, 0, 9);
  }),
  coal: ore('#77777e', '#3a3a3d'),
  potatoesAndMaize: icon((pen) => {
    pen.ellipse('#e5bd45', 3.4, -2, 3.2, 7, 0.3);
    for (let i = 0; i < 3; i++) {
      pen.line('#c69a2c', 0.9, 2.6 - i, -6 + i * 3, 6.6 - i, -5.4 + i * 3);
    }
    pen.shape(pen.t.tree2, 0, 8, -1.4, -1, 2.6, 4, 7, 0, 3.4, 8);
    pen.ellipse('#b08a58', -4.4, 5, 5, 3.6, -0.2);
    pen.circle('#8d6b40', -6, 4.4, 0.8);
    pen.circle('#8d6b40', -3, 6, 0.7);
  }),
  sugar: icon((pen) => {
    for (const x of [-4.4, 0, 4.4]) {
      pen.line('#93b35a', 2.8, x, 9, x, -6);
      pen.line('#6f8f3e', 1, x - 1.3, -2, x + 1.3, -2);
      pen.line('#6f8f3e', 1, x - 1.3, 3, x + 1.3, 3);
      pen.curve(pen.t.tree2, 1.5, x, -6, x + 2, -10, x + 4.4, -8);
    }
  }),
  cotton: icon((pen) => {
    pen.line(WOOD, 1.5, 0, 9, 0, 3);
    const puffs = [
      [-3.6, 0],
      [3.6, 0],
      [0, -4.6],
      [0, -0.6],
    ] as const;
    for (const [x, y] of puffs) {
      pen.circle('#c7cdca', x, y + 0.8, 4);
      pen.circle('#f7f8f5', x, y, 3.8);
    }
    pen.shape('#8a6a45', -7, 1, 0, 7, 7, 1, 0, 4);
  }),
  coffee: icon((pen) => {
    pen.ellipse('#6b432a', -4, -3, 4.2, 5.8, 0.5);
    pen.curve('#3f2616', 1.2, -2, -7.4, -4.6, -3, -6, 1.4);
    pen.ellipse('#6b432a', 4, 3, 4.2, 5.8, 0.5);
    pen.curve('#3f2616', 1.2, 6, -1.4, 3.4, 3, 2, 7.4);
  }),
  oil: icon((pen) => {
    pen.shape('#2f2d33', 0, -10, 5.4, 0.4, -5.4, 0.4);
    pen.circle('#2f2d33', 0, 3, 6.1);
    pen.ellipse('rgba(255,255,255,0.4)', -2.4, 3, 1.2, 2.6, 0.2);
  }),
} satisfies Record<string, Sprite>;
