import type { Graphics } from 'pixi.js';
import type { Theme } from '../theme.ts';
import type { Ink } from './ground-palette.ts';
import type { Course } from './road-course.ts';
import { beside, pointAt } from './road-line.ts';

/** A part of a road, as distances from its start. */
export type Stretch = readonly [from: number, to: number];

/** What is drawn of a road today. */
export interface RoadState {
  laid: readonly Stretch[];
  /** Where it will go. */
  planned: readonly Stretch[];
  paved: readonly Stretch[];
  /** Where a dirt road will be paved. */
  paving: readonly Stretch[];
}
export type Seen = 'far' | 'near' | 'close';

const ROUND = { cap: 'round', join: 'round' } as const;
const FLAT = { cap: 'butt', join: 'round' } as const;
/** Widths, in map units. */
const DIRT = 5;
const PAVED = 8;
const FAR = 3;
/** From far away a road is never thinner than this on the screen, in pixels. */
const THINNEST = 2;
const DASH = 9;
const GAP = 8;
/** How long a slab is. They lie in two rows, like bricks. */
const SLAB = 5.4;
const PLANK = 4;

/** Stones and slabs differ a little, and always in the same way. */
function luck(n: number): number {
  const value = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return value - Math.floor(value);
}

/**
 * The roads of the mockup that was approved on 2027-01-01. Curves, colours, dashes and bridges are
 * from mockup 0.2. Stones and slabs are seen only from close by.
 */
export function drawRoad(
  draw: Graphics,
  course: Course,
  { laid, planned, paved, paving }: RoadState,
  theme: Theme,
  road: Ink,
  { seen, zoom }: { seen: Seen; zoom: number },
): void {
  const far = seen === 'far';
  const dirt = far ? Math.max(FAR, THINNEST / zoom) : DIRT;
  const scale = far ? dirt / FAR : 1;
  for (const part of planned) {
    dashes(draw, course, part, { ink: road, width: far ? dirt : 3, scale });
  }
  for (const part of laid) {
    trace(draw, course, part);
    draw.stroke({ ...road, width: dirt, ...ROUND });
  }
  if (seen === 'close') drawStones(draw, course, laid, paved, theme);
  for (const part of paving) {
    const look = far ? { width: dirt * 0.6, scale } : { width: 1.6, scale: 0.7 };
    dashes(draw, course, part, { ink: { color: theme.stone2 }, ...look });
  }
  const wide = far ? dirt * 1.5 : PAVED;
  for (const part of paved) {
    trace(draw, course, part);
    draw.stroke({ color: theme.stone, width: wide, ...FLAT });
    if (seen === 'close') {
      drawSlabs(draw, course, part, theme);
      continue;
    }
    trace(draw, course, part);
    draw.stroke({ color: theme.stone2, width: wide * (far ? 0.6 : 0.68), ...FLAT });
  }
  if (far) return;
  for (const { from, to } of course.bridges) {
    for (const [a, b] of laid) {
      const part = [Math.max(from, a), Math.min(to, b)] as const;
      if (part[1] > part[0]) drawBridge(draw, course, part, from, theme);
    }
  }
}

function trace(draw: Graphics, course: Course, [from, to]: Stretch): void {
  const start = pointAt(course, from);
  draw.moveTo(start.x, start.y);
  course.points.forEach(({ x, y }, i) => {
    const along = course.at[i] ?? 0;
    if (along > from && along < to) draw.lineTo(x, y);
  });
  const end = pointAt(course, to);
  draw.lineTo(end.x, end.y);
}

/** Dashes lie in the same places however much is done, so that they do not crawl. */
function dashes(
  draw: Graphics,
  course: Course,
  [from, to]: Stretch,
  { ink, width, scale }: { ink: Ink | { color: string }; width: number; scale: number },
): void {
  const every = (DASH + GAP) * scale;
  let any = false;
  for (let along = Math.ceil(from / every) * every; along < to; along += every) {
    trace(draw, course, [along, Math.min(to, along + DASH * scale)]);
    any = true;
  }
  if (any) draw.stroke({ ...ink, width, ...FLAT });
}

const isIn = (parts: readonly Stretch[], along: number, spare = 0): boolean =>
  parts.some(([from, to]) => along >= from - spare && along < to + spare);

/** Small stones along the edges. A road costs stone. */
function drawStones(
  draw: Graphics,
  course: Course,
  laid: readonly Stretch[],
  paved: readonly Stretch[],
  { shadow, stone, stone2 }: Theme,
): void {
  const bridges = course.bridges.map(({ from, to }): Stretch => [from, to]);
  for (let i = 0, along = 3; along < course.length; i++, along += 5 + luck(i) * 7) {
    if (!isIn(laid, along) || isIn(paved, along, 3) || isIn(bridges, along, 2)) continue;
    const side = (i % 2 ? 1 : -1) * (2.7 + luck(i + 50) * 0.6);
    const { x, y } = beside(course, along, side);
    const size = 0.8 + luck(i + 90) * 0.6;
    draw.ellipse(x + 0.3, y + 0.5, size * 1.25, size).fill(shadow);
    draw.ellipse(x, y, size * 1.2, size * 0.9).fill(i % 3 ? stone2 : stone);
  }
}

function drawSlabs(draw: Graphics, course: Course, [from, to]: Stretch, theme: Theme): void {
  for (const row of [0, 1]) {
    const shift = (row * -SLAB) / 2;
    for (let i = Math.floor((from - shift) / SLAB); i * SLAB + shift < to; i++) {
      const a = Math.max(from, i * SLAB + shift + 0.35);
      const b = Math.min(to, (i + 1) * SLAB + shift - 0.35);
      if (b - a < 0.8) continue;
      const [inner, outer] = row ? [0.3, PAVED / 2 - 0.45] : [-0.3, -PAVED / 2 + 0.45];
      const slab = [
        beside(course, a, inner),
        beside(course, b, inner),
        beside(course, b, outer),
        beside(course, a, outer),
      ];
      draw.poly(slab).fill(theme.stone2);
      if (luck(i * 2 + row) <= 0.66) continue;
      const other = luck(i + row * 31) > 0.5 ? theme.wall : theme.stone;
      draw.poly(slab).fill({ color: other, alpha: 0.5 });
    }
  }
}

/** The bridge of mockup 0.2. Its planks are laid one after another. */
function drawBridge(
  draw: Graphics,
  course: Course,
  [from, to]: Stretch,
  first: number,
  { shadow, wall, roof2 }: Theme,
): void {
  const half = PAVED / 2 + 1;
  const floor = (down: number): { x: number; y: number }[] =>
    [
      beside(course, from, -half),
      beside(course, to, -half),
      beside(course, to, half),
      beside(course, from, half),
    ].map(({ x, y }) => ({ x, y: y + down }));
  draw.poly(floor(2.4)).fill(shadow);
  draw.poly(floor(0)).fill(wall);
  const line = (a: { x: number; y: number }, b: { x: number; y: number }): void =>
    void draw.moveTo(a.x, a.y).lineTo(b.x, b.y);
  let planks = false;
  for (let along = first + 3; along < to; along += PLANK) {
    if (along < from) continue;
    line(beside(course, along, -half), beside(course, along, half));
    planks = true;
  }
  if (planks) draw.stroke({ color: roof2, width: 0.8 });
  for (const side of [-half, half]) line(beside(course, from, side), beside(course, to, side));
  draw.stroke({ color: roof2, width: 1.8, cap: 'round' });
}

/** What somebody carries to where a road is laid: a field stone, or a cut one. */
export function drawCarried(draw: Graphics, { stone, stone2 }: Theme, cut: boolean): void {
  if (cut) {
    draw.roundRect(-2.6, -1.5, 5.2, 3, 0.5).fill(stone);
    draw.roundRect(-2.6, -1.9, 5.2, 2.4, 0.5).fill(stone2);
  } else {
    draw.ellipse(0, 0, 2.1, 1.6).fill(stone);
    draw.ellipse(-0.4, -0.5, 1.2, 0.7).fill(stone2);
  }
}
