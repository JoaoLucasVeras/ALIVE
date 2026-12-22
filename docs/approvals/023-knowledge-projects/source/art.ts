import type { Pen } from '../../../../game/apps/client/src/render/sprites/pen.ts';
import type { Sprite } from '../../../../game/apps/client/src/render/sprites/sprite.ts';
import { THEMES } from '../../../../game/apps/client/src/theme.ts';
import { MORE } from '../../011-larger-world/source/art.ts';

/** The six great projects, drawn with the pen of the Stone era camp and the stone, gold and lit windows of mockup 0.2. */
const DOOR = '#3d2a1c', LIGHT = '#f6cf7d', GOLD = '#e0b03c', WOOD = '#7a5638';
const isDark = (pen: Pen): boolean => pen.t.fog === THEMES.dark.fog;
const more = (pen: Pen) => (isDark(pen) ? MORE.dark : MORE.light);
const own = (light: string, dark: string) => (pen: Pen): string => (isDark(pen) ? dark : light);
const clay = own('#d6a878', '#a98259'), clay2 = own('#c08d5e', '#8f6a45'), copper = own('#7fb8a2', '#5b8f7c'), copper2 = own('#5f9a86', '#457364');
const glass = own('#cfe6ee', '#7fa3b3'), glass2 = own('#a9cfdd', '#5f8596'), iron = own('#4f6670', '#33454d'), pale = own('#eceae4', '#b7b4ab'), pale2 = own('#d6d3ca', '#9a978e');
const shade = (pen: Pen, x: number, y: number, w: number, h: number): void => pen.rect(pen.t.shadow, x, y, w, h);
const arch = (pen: Pen, ink: string, x: number, foot: number, half: number, tall: number): void => pen.path(ink, `M${x - half} ${foot}L${x - half} ${foot - tall + half}Q${x - half} ${foot - tall} ${x} ${foot - tall}Q${x + half} ${foot - tall} ${x + half} ${foot - tall + half}L${x + half} ${foot}Z`);
const lit = (pen: Pen, x: number, foot: number, half: number, tall: number): void => { arch(pen, DOOR, x, foot, half + 0.9, tall + 0.9); arch(pen, LIGHT, x, foot - 0.6, half, tall - 0.6); pen.line(DOOR, 0.6, x, foot, x, foot - tall); };
const flag = (pen: Pen, x: number, foot: number, top: number): void => {
  pen.line(pen.t.roof2, 1.2, x, foot, x, top);
  pen.path(pen.t.accent, `M${x + 0.6} ${top}Q${x + 5} ${top - 1.6} ${x + 10} ${top + 1}L${x + 8} ${top + 3.4}L${x + 10} ${top + 6}Q${x + 5} ${top + 4} ${x + 0.6} ${top + 6.4}Z`);
};

interface Design {
  /** The top of the finished building. The foot is always at 14. */
  top: number;
  /** How wide the scaffold has to be at a height, as [height, half the width], from the foot up. */
  wide: [number, number][];
  draw(pen: Pen): void;
}
const FOOT = 14;
export const DESIGNS: Record<string, Design> = {
  house_of_tablets: {
    top: -62, wide: [[14, 41], [-5, 30], [-22, 19], [-39, 11]],
    draw(pen) {
      const step = (half: number, foot: number, tall: number): void => {
        pen.shape(clay(pen), -half, foot, -half + 2.5, foot - tall, half - 2.5, foot - tall, half, foot);
        pen.shape(pen.t.shadow, half * 0.35, foot, half * 0.35, foot - tall, half - 2.5, foot - tall, half, foot);
        for (let x = -half + 7; x < half - 4; x += 7) pen.line(clay2(pen), 1.6, x, foot - 1, x, foot - tall + 3.4);
        pen.rect(clay2(pen), -half + 1.6, foot - tall - 1, half * 2 - 3.2, 2.8);
      };
      step(40, 14, 19); step(29, -5, 17); step(18, -22, 17);
      // The shrine on top, with tablets set into its wall.
      pen.rect(pen.t.wall, -10, -53, 20, 14); shade(pen, 3, -53, 7, 14);
      pen.rect(pen.t.accent, -11.4, -56, 22.8, 3.6); pen.rect(GOLD, -11.4, -57.4, 22.8, 1.6);
      for (const x of [-7.4, 7.4]) { pen.rect(clay2(pen), x - 1.8, -49, 3.6, 5.4, 0.9); pen.line(DOOR, 0.5, x - 0.9, -47.4, x + 0.9, -47.4); pen.line(DOOR, 0.5, x - 0.9, -45.8, x + 0.9, -45.8); }
      arch(pen, DOOR, 0, -39, 3, 10);
      // One long stair from the ground to the shrine.
      pen.shape(pen.t.wall, -7.6, 15, -4, -39, 4, -39, 7.6, 15);
      pen.shape(pen.t.shadow, 2.4, 15, 1.4, -39, 4, -39, 7.6, 15);
      for (let y = 12; y > -38; y -= 3.6) { const w = 4 + ((y + 39) / 54) * 3.4; pen.line(clay2(pen), 0.8, -w, y, w, y); }
      for (const s of [-1, 1]) { pen.line(clay2(pen), 1.8, s * 7.8, 15, s * 4.2, -39); pen.rect(clay2(pen), s * 13 - 2, 8, 4, 6); pen.circle('#f2a33c', s * 13, 6, 2.2); }
    },
  },
  great_academy: {
    top: -46, wide: [[14, 44], [-14, 42], [-26, 18]],
    draw(pen) {
      const { stone, stone2 } = more(pen);
      const temple = (x: number, half: number, foot: number, tall: number, n: number): void => {
        pen.rect(stone, x - half - 2, foot - 2, half * 2 + 4, 3.4); pen.rect(DOOR, x - half + 1, foot - tall, half * 2 - 2, tall - 2);
        for (let k = 0; k < n; k++) { const at = x - half + 1.4 + (k * (half * 2 - 6)) / (n - 1); pen.rect(pen.t.snow, at, foot - tall, 3.4, tall - 2); shade(pen, at + 2, foot - tall, 1.4, tall - 2); }
        pen.rect(stone2, x - half - 1.4, foot - tall - 2.6, half * 2 + 2.8, 3.4);
        pen.shape(pen.t.roof, x - half - 3.4, foot - tall - 2.2, x, foot - tall - 5 - half * 0.42, x + half + 3.4, foot - tall - 2.2);
        pen.shape(pen.t.snow, x - half + 2.6, foot - tall - 3.4, x, foot - tall - 4.4 - half * 0.26, x + half - 2.6, foot - tall - 3.4);
      };
      // The long hall behind, and a temple front at each end.
      pen.rect(DOOR, -34, -16, 68, 16);
      for (let x = -33; x < 33; x += 6) { pen.rect(pen.t.snow, x, -16, 2.6, 16); shade(pen, x + 1.6, -16, 1, 16); }
      pen.shape(pen.t.roof, -38, -16, -33, -25, 33, -25, 38, -16); pen.shape(pen.t.shadow, 12, -16, 12, -25, 33, -25, 38, -16);
      temple(0, 14, -1, 22, 5); pen.circle(GOLD, 0, -28, 1.8);
      temple(-34, 9, 6, 17, 4); temple(34, 9, 6, 17, 4);
      // Seats in a half circle, where people listen and argue.
      for (const [r, ink] of [[25, stone], [21, stone2], [17, stone], [13, stone2], [9, pen.t.road]] as const) pen.path(ink, `M${-r} 0A${r} ${r * 0.58} 0 0 0 ${r} 0L${r} -1.4L${-r} -1.4Z`);
      pen.rect(stone2, -2.2, -2, 4.4, 4); pen.circle(GOLD, 0, -3.6, 1.8);
      for (const x of [-41, 41]) { pen.ellipse(pen.t.shadow, x + 2, 13, 5, 2); pen.line(WOOD, 1.6, x, 13, x, 7); pen.circle(pen.t.tree, x, 4, 5); pen.circle(pen.t.tree2, x - 1.4, 2.6, 2.8); }
      flag(pen, 0, -33, -45);
    },
  },
  great_library: {
    top: -86, wide: [[14, 42], [-24, 34], [-50, 15]],
    draw(pen) {
      const { stone, stone2 } = more(pen);
      // Side wings, leaning on buttresses.
      pen.rect(stone2, -38, -14, 76, 28); shade(pen, 17, -14, 21, 28);
      pen.shape(pen.t.roof2, -41, -12, -34, -24, 34, -24, 41, -12);
      for (const x of [-33, -24.5, 24.5, 33]) lit(pen, x, 6, 2.2, 13);
      for (const x of [-38.5, -28.8, 28.8, 38.5]) { pen.shape(stone, x - 2.6, 14, x - 1.6, -13, x + 1.6, -13, x + 2.6, 14); pen.shape(stone2, x - 1.6, -13, x, -19, x + 1.6, -13); }
      // The tall middle.
      pen.rect(stone2, -18, -38, 36, 52); shade(pen, 6, -38, 12, 52);
      pen.shape(pen.t.roof, -21, -37, 0, -62, 21, -37); pen.shape(pen.t.shadow, 0, -62, 21, -37, 6, -37);
      pen.shape(stone2, -14.6, -37.6, 0, -55, 14.6, -37.6);
      pen.circle(DOOR, 0, -30, 8); pen.circle(LIGHT, 0, -30, 6.8);
      for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; pen.line(DOOR, 0.8, 0, -30, Math.cos(a) * 6.8, -30 + Math.sin(a) * 6.8); }
      pen.circle(pen.t.accent, 0, -30, 2.2);
      for (const x of [-10.6, 10.6]) lit(pen, x, -2, 2.4, 15);
      pen.rect(stone, -20, 9, 40, 5);
      arch(pen, stone, 0, 14, 8, 19); arch(pen, DOOR, 0, 14, 5.6, 16); pen.line(GOLD, 0.8, 0, 14, 0, 0);
      // An open book over the door.
      pen.path(pen.t.snow, 'M0 -13.6Q-3 -16.4 -6.2 -15.4L-6.200 -9.600Q-3 -10.400 0 -8Z'); pen.path(pen.t.wall, 'M0 -13.6Q3 -16.4 6.2 -15.4L6.200 -9.600Q3 -10.400 0 -8Z'); pen.line(pen.t.roof2, 0.8, 0, -13.6, 0, -8);
      for (const s of [-1, 1]) { pen.rect(stone2, s * 20 - 5, -50, 10, 64); shade(pen, s * 20 + 1, -50, 4, 64); pen.rect(stone, s * 20 - 6.2, -52, 12.4, 3.6); pen.shape(pen.t.roof, s * 20 - 7, -51.6, s * 20, -72, s * 20 + 7, -51.6); pen.shape(pen.t.shadow, s * 20, -72, s * 20 + 7, -51.6, s * 20 + 1.4, -51.6); lit(pen, s * 20, -34, 1.7, 9); lit(pen, s * 20, -12, 1.7, 9); }
      flag(pen, 0, -61, -84);
    },
  },
  great_observatory: {
    top: -90, wide: [[14, 40], [-8, 21], [-42, 21], [-60, 14]],
    draw(pen) {
      const { stone, stone2 } = more(pen);
      // Two low wings of plaster and red roof tiles.
      for (const s of [-1, 1]) {
        pen.rect(pen.t.wall, s * 28 - 11, -8, 22, 22); pen.rect(stone, s * 28 - 11, 11, 22, 3);
        if (s > 0) shade(pen, 28, -8, 11, 22);
        pen.shape(pen.t.roof, s * 28 - 13.4, -7, s * 28 - 9, -18, s * 28 + 9, -18, s * 28 + 13.4, -7);
        for (const x of [-6, 2]) lit(pen, s * 28 + x + 2, 5, 1.9, 9);
        pen.circle(copper2(pen), s * 28, -20, 3.4); pen.line(GOLD, 1, s * 28, -23, s * 28, -27);
      }
      // The round tower.
      pen.rect(pen.t.wall, -18, -38, 36, 52); shade(pen, 6, -38, 12, 52); pen.ellipse(pen.t.wall, 0, 13, 18, 3);
      for (const y of [-14, 9]) pen.rect(stone2, -19, y, 38, 3);
      for (const x of [-11.5, 0, 11.5]) lit(pen, x, -19, 2.4, 13);
      for (const x of [-11.5, 11.5]) lit(pen, x, 5, 2.2, 12);
      arch(pen, DOOR, 0, 14, 4.6, 14); pen.circle(GOLD, 0, -3.4, 2);
      pen.rect(stone, -22, -42, 44, 4.6); for (let x = -20; x <= 20; x += 5) pen.line(stone2, 1.2, x, -42, x, -47); pen.line(stone2, 1.6, -21, -47, 21, -47);
      // The dome opens, and the telescope looks out.
      pen.path(copper(pen), 'M-18 -44Q-18 -74 0 -75Q18 -74 18 -44Z'); pen.path(pen.t.shadow, 'M5 -44Q9 -68 0 -75Q18 -74 18 -44Z');
      for (const x of [-12.5, -5.5]) pen.curve(copper2(pen), 1.1, x, -45, x * 0.95, -64, -1.4, -74);
      pen.path(DOOR, 'M3 -45L3.400 -73.500Q7.500 -72.500 10.600 -68.500L11 -45Z');
      pen.line(GOLD, 5.4, 5, -52, 22, -69); pen.line('#b98a24', 2, 7.4, -51, 24, -67.6); pen.line(GOLD, 7.4, 20.4, -67.4, 24.4, -71.4); pen.circle(glass(pen), 25.4, -72.4, 2.8);
      pen.circle(GOLD, -1, -76.4, 2); flag(pen, -1, -77, -89);
    },
  },
  great_exhibition: {
    top: -72, wide: [[14, 48], [-14, 44], [-30, 17]],
    draw(pen) {
      const { stone } = more(pen);
      const pane = (x: number, y: number, w: number, h: number, n: number): void => {
        pen.rect(glass(pen), x, y, w, h); pen.rect(glass2(pen), x + w * 0.62, y, w * 0.38, h); pen.shape('rgba(255,255,255,.35)', x + w * 0.1, y + h, x + w * 0.24, y, x + w * 0.34, y, x + w * 0.2, y + h);
        for (let k = 0; k <= n; k++) pen.line(iron(pen), 1.1, x + (w * k) / n, y, x + (w * k) / n, y + h);
        pen.line(iron(pen), 1.1, x, y + h / 2, x + w, y + h / 2); pen.line(iron(pen), 1.7, x, y, x + w, y);
      };
      pen.rect(stone, -46, 11, 92, 3.6);
      pane(-44, -8, 88, 19, 18); pane(-36, -21, 72, 13, 14);
      for (let x = -43; x < 44; x += 9.8) pen.shape(pen.t.accent, x, -8, x + 4.6, -8, x + 2.3, -3.6);
      // The high arched middle, tall enough for a tree inside.
      pen.path(glass(pen), 'M-16 14L-16 -34Q-16 -52 0 -53Q16 -52 16 -34L16 14Z'); pen.path(glass2(pen), 'M5 14L5 -52Q16 -50 16 -34L16 14Z');
      pen.line(WOOD, 1.8, 0, 11, 0, -10); pen.circle(pen.t.tree, 0, -17, 8.6); pen.circle(pen.t.tree2, -2.6, -19.6, 4.8);
      pen.path('rgba(255,255,255,.3)', 'M-13 8L-13 -32Q-12 -44 -6 -48L-6 8Z');
      for (const r of [16, 11, 5.6]) { pen.line(iron(pen), 1.2, -r, 13, -r, -34); pen.line(iron(pen), 1.2, r, 13, r, -34); pen.path('rgba(0,0,0,0)', ''); pen.curve(iron(pen), 1.3, -r, -34, -r, -36 - r * 1.05, 0, -37 - r); pen.curve(iron(pen), 1.3, r, -34, r, -36 - r * 1.05, 0, -37 - r); }
      for (const y of [-34, -21, -8]) pen.line(iron(pen), 1.3, -16, y, 16, y);
      for (let k = 1; k < 6; k++) { const a = Math.PI * (k / 6); pen.line(iron(pen), 0.8, 0, -34, Math.cos(a) * 15, -34 - Math.sin(a) * 17.5); }
      pen.rect(iron(pen), -9, 2, 18, 12); pen.rect(DOOR, -7.6, 4, 15.2, 10); pen.line(GOLD, 0.9, 0, 4, 0, 14);
      flag(pen, 0, -52, -70); for (const x of [-35, 35]) flag(pen, x, -21, -34); for (const x of [-44, 43]) flag(pen, x, -8, -20);
    },
  },
  world_knowledge_project: {
    top: -88, wide: [[14, 46], [-16, 40], [-30, 24]],
    draw(pen) {
      // Two white halls with bands of window.
      for (const s of [-1, 1]) {
        const x = s * 31;
        pen.rect(pale(pen), x - 14, -22, 28, 36, 2); shade(pen, x + 4, -22, 10, 36);
        for (const y of [-17, -9, -1, 7]) { pen.rect(iron(pen), x - 11, y, 22, 4.2, 1); for (let k = 0; k < 5; k++) pen.rect((k * 3 + y + (s > 0 ? 1 : 0)) % 4 ? LIGHT : glass2(pen), x - 10 + k * 4.2, y + 0.8, 3, 2.6); }
        pen.rect(pale2(pen), x - 15, -24.4, 30, 3.4, 1);
        // Masts that reach the world.
        pen.line(iron(pen), 1.6, x + s * 6, -24, x + s * 6, -54); for (const y of [-32, -40, -48]) pen.line(iron(pen), 1, x + s * 6 - 3.4, y, x + s * 6 + 3.4, y);
        pen.circle(pen.t.danger, x + s * 6, -55, 1.6);
        pen.path(pale(pen), `M${x - s * 12} -34Q${x - s * 6} -23 ${x + s * 1} -32Z`); pen.line(iron(pen), 1.2, x - s * 5.6, -29, x - s * 5.6, -24); pen.line(iron(pen), 0.8, x - s * 5.6, -31, x - s * 6.4, -37);
      }
      // The globe on its stand of concrete.
      pen.shape(pale2(pen), -22, 14, -13, -14, 13, -14, 22, 14); pen.shape(pen.t.shadow, 7, 14, 4, -14, 13, -14, 22, 14);
      arch(pen, DOOR, 0, 14, 7, 15); arch(pen, LIGHT, 0, 14, 5.4, 12.6); pen.line(DOOR, 0.8, 0, 14, 0, 1.6);
      pen.circle(iron(pen), 0, -38, 26.4); pen.circle(pen.t.water, 0, -38, 24.8);
      pen.path(pen.t.tree2, 'M-19 -52Q-10 -61 -2 -59Q2 -54 -4 -50Q-8 -47 -9 -41Q-14 -38 -17 -43Q-22 -45 -19 -52Z'); pen.path(pen.t.tree2, 'M-10 -34Q-3 -38 1 -32Q1 -25 -4 -19Q-8 -20 -8 -26Q-12 -29 -10 -34Z');
      pen.path(pen.t.tree2, 'M6 -56Q14 -56 20 -49Q23 -42 21 -37Q16 -35 14 -40Q8 -42 9 -47Q4 -51 6 -56Z'); pen.path(pen.t.tree2, 'M10 -31Q16 -33 18 -27Q15 -21 10 -22Q8 -27 10 -31Z');
      pen.path(pen.t.shadow, 'M8 -61.500A24.800 24.800 0 0 1 8 -14.500Q22 -38 8 -61.500Z'); pen.path('rgba(255,255,255,.22)', 'M-20 -48Q-14 -60 -4 -61Q-14 -54 -17 -44Z');
      const towns: [number, number][] = [[-13, -48], [-4, -28], [13, -47], [14, -27], [0, -54]];
      for (const [a, b] of [[0, 1], [0, 4], [4, 2], [2, 3], [1, 3]] as const) { const [ax, ay] = towns[a]!, [bx, by] = towns[b]!; pen.curve(LIGHT, 1, ax, ay, (ax + bx) / 2, (ay + by) / 2 - 7, bx, by); }
      for (const [x, y] of towns) { pen.circle(pen.t.snow, x, y, 2); pen.circle(GOLD, x, y, 1.3); }
      pen.rect(pale(pen), -15, -15.6, 30, 3.4, 1); flag(pen, 0, -64, -80);
    },
  },
};

/** From cleared ground (0) to finished (STEPS). The building rises, and its scaffold with it. */
export const STEPS = 20;
function site(pen: Pen, d: Design, step: number): void {
  const { stone2 } = more(pen), done = step === STEPS, broad = d.wide[0]![1];
  pen.ellipse(pen.t.shadow, 4, 14, broad + 4, 8); pen.ellipse(pen.t.road, 0, 14, broad + 3, 7);
  const line = FOOT - (FOOT + 6 - d.top) * (step / STEPS);
  if (step) {
    pen.c.save(); pen.c.beginPath(); pen.c.rect(-70, done ? -120 : line, 140, 160); pen.c.clip(); d.draw(pen); pen.c.restore();
  }
  if (done) return;
  const halfAt = (y: number): number => { let half = broad; for (const [at, w] of d.wide) if (y <= at) half = w; return half + 2.5; };
  if (step) {
    const top = line - 5;
    for (let y = FOOT; y > line; y -= 12) {
      const half = halfAt(y), up = Math.max(top, y - 12);
      for (const s of [-1, 1]) { pen.line(WOOD, 1.7, s * half, y, s * half, up); pen.line(WOOD, 0.9, s * half, y, s * (half - 7), up); pen.line(WOOD, 1.7, s * (half - 7), y, s * (half - 7), up); pen.line(pen.t.field2, 1.8, s * (half + 1.6), y - 11, s * (half - 8.4), y - 11); }
    }
    const half = halfAt(line);
    for (let x = -half; x <= half + 0.1; x += (half * 2) / Math.max(3, Math.round(half / 7))) pen.line(WOOD, 1.5, x, line + 3, x, top);
    pen.rect(pen.t.field2, -half - 2, line - 1.4, half * 2 + 4, 2.8, 0.6); pen.rect(pen.t.shadow, 0, line - 1.4, half + 2, 2.8, 0.6);
    // A hoist lifts the next load.
    const hoist = -half + 5; pen.line(WOOD, 2, hoist, line, hoist, line - 17); pen.line(WOOD, 1.8, hoist, line - 16, hoist - 12, line - 13); pen.line(DOOR, 0.6, hoist - 11, line - 13, hoist - 11, line - 4); pen.rect(stone2, hoist - 13.6, line - 4, 5.2, 4);
  } else for (const [x, y] of [[-broad, 14], [-broad * 0.5, 9], [broad * 0.5, 9], [broad, 14], [broad * 0.5, 19], [-broad * 0.5, 19]] as const) { pen.line(WOOD, 1.6, x, y + 1, x, y - 6); pen.rect(pen.t.accent, x - 1.4, y - 6.6, 2.8, 2.4); }
  // What was brought today.
  for (const [x, y] of [[broad - 8, 18], [broad - 2, 19], [broad - 5, 15.4]] as const) { pen.rect(stone2, x - 3, y - 2, 6, 4, 0.6); pen.rect(pen.t.shadow, x + 0.6, y - 2, 2.4, 4, 0.6); }
  for (const y of [20, 18, 16.2]) pen.line(pen.t.field2, 1.7, -broad + 2, y, -broad + 15, y - 0.6);
}
export const PROJECT_ART: Record<string, Sprite> = {};
for (const [id, d] of Object.entries(DESIGNS)) for (let step = 0; step <= STEPS; step++) PROJECT_ART[`project-${id}-${step}`] = { box: [-64, Math.min(d.top - 26, -40), 66, 26], draw: (pen) => site(pen, d, step) };
