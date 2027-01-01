// How roads look. Colours, curve, width, dashes and bridges are those of mockup 0.2. New: the stones beside a dirt road, and the slabs of a paved one.
import type { Graphics } from 'pixi.js';
import type { Theme } from '../../../../game/apps/client/src/theme.ts';
import { THEMES } from '../../../../game/apps/client/src/theme.ts';
import type { Way } from './ways.ts';
import { pointAt } from './ways.ts';

/** From mockup 0.2, where streets of large towns have these colours. */
const STONE = { light: { stone: '#b9b3a8', slab: '#d3cdc1' }, dark: { stone: '#8a857c', slab: '#a19b90' } };
const ROUND = { cap: 'round', join: 'round' } as const, FLAT = { cap: 'butt', join: 'round' } as const;
const DIRT = 5, FAR = 3, PAVED = 8, DASH = 9, GAP = 8;
/** From far away a road is never thinner than this on the screen, in pixels. */
const SEEN = 2;
export type Seen = 'far' | 'near' | 'close';
/** How far a road is laid, and how far it is paved, from its start. `planned`: work on the rest has begun. */
export interface Laid { laid: number; paved: number; planned: boolean; paving: boolean }

const luck = (n: number): number => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
function trace(g: Graphics, way: Way, from: number, to: number): void {
  const a = pointAt(way, from); g.moveTo(a.x, a.y);
  way.points.forEach((p, i) => { if (way.at[i]! > from && way.at[i]! < to) g.lineTo(p.x, p.y); });
  const b = pointAt(way, to); g.lineTo(b.x, b.y);
}
const beside = (way: Way, s: number, side: number) => { const { x, y, turn } = pointAt(way, s); return { x: x - Math.sin(turn) * side, y: y + Math.cos(turn) * side, turn }; };
const overWater = (way: Way, s: number): boolean => way.bridges.some(({ from, to }) => s > from - 2 && s < to + 2);
function dashes(g: Graphics, way: Way, from: number, color: string, width: number, scale = 1): void {
  for (let s = Math.ceil(from / ((DASH + GAP) * scale)) * (DASH + GAP) * scale; s < way.length; s += (DASH + GAP) * scale) trace(g, way, s, Math.min(way.length, s + DASH * scale));
  g.stroke({ color, width, ...FLAT });
}

export function drawRoad(g: Graphics, way: Way, { laid, paved, planned, paving }: Laid, theme: Theme, seen: Seen, zoom = 1): void {
  const { stone, slab } = STONE[theme === THEMES.dark ? 'dark' : 'light'], far = seen === 'far', close = seen === 'close';
  const dirt = far ? Math.max(FAR, SEEN / zoom) : DIRT, wide = far ? dirt * 1.5 : PAVED, scale = far ? dirt / FAR : 1;
  if (planned && laid < way.length) dashes(g, way, laid, theme.road, far ? dirt : 3, scale);
  if (laid > 0) { trace(g, way, 0, laid); g.stroke({ color: theme.road, width: dirt, ...ROUND }); }
  if (close) {
    // Stones along the edges. A road costs stone.
    for (let i = 0, s = 3; s < laid; i++, s += 5 + luck(i) * 7) {
      if (s < paved + 3 || overWater(way, s)) continue;
      const { x, y } = beside(way, s, (i % 2 ? 1 : -1) * (2.7 + luck(i + 50) * 0.6)), r = 0.8 + luck(i + 90) * 0.6;
      g.ellipse(x + 0.3, y + 0.5, r * 1.25, r).fill(theme.shadow); g.ellipse(x, y, r * 1.2, r * 0.9).fill(i % 3 ? slab : stone);
    }
  }
  if (paving && paved < laid) dashes(g, way, paved, slab, far ? dirt * 0.6 : 1.6, far ? scale : 0.7);
  if (paved > 0) {
    trace(g, way, 0, paved); g.stroke({ color: stone, width: wide, ...FLAT });
    if (!close) { trace(g, way, 0, paved); g.stroke({ color: slab, width: wide * (far ? 0.6 : 0.68), ...FLAT }); }
    else {
      // Two rows of cut slabs, laid like bricks.
      const LONG = 5.4, half = PAVED / 2;
      for (const row of [0, 1]) for (let i = 0, s = row * -LONG / 2; s < paved; i++, s += LONG) {
        const a = Math.max(0, s + 0.35), b = Math.min(paved, s + LONG - 0.35); if (b - a < 0.8) continue;
        const [inner, outer] = row ? [0.3, half - 0.45] : [-0.3, -half + 0.45], corners = [beside(way, a, inner), beside(way, b, inner), beside(way, b, outer), beside(way, a, outer)];
        g.poly(corners).fill(slab); if (luck(i * 2 + row) > 0.66) g.poly(corners).fill({ color: luck(i + row * 31) > 0.5 ? theme.wall : stone, alpha: 0.5 });
      }
    }
  }
  if (far) return;
  for (const { from, to } of way.bridges) bridge(g, way, from, to, laid, theme);
}

/** The plank bridge of mockup 0.2. Its planks are laid one after another. */
function bridge(g: Graphics, way: Way, from: number, to: number, laid: number, theme: Theme): void {
  const end = Math.min(to, laid), half = (PAVED + 2) / 2; if (end <= from) return;
  const band = (a: number, b: number, side: number, down: number) => [beside(way, a, -side), beside(way, b, -side), beside(way, b, side), beside(way, a, side)].map(({ x, y }) => ({ x, y: y + down }));
  g.poly(band(from, end, half, 2.4)).fill(theme.shadow); g.poly(band(from, end, half, 0)).fill(theme.wall);
  for (let s = from + 3; s < end; s += 4) { const a = beside(way, s, -half), b = beside(way, s, half); g.moveTo(a.x, a.y).lineTo(b.x, b.y); } g.stroke({ color: theme.roof2, width: 0.8 });
  for (const side of [-half, half]) { const a = beside(way, from, side), b = beside(way, end, side); g.moveTo(a.x, a.y).lineTo(b.x, b.y); } g.stroke({ color: theme.roof2, width: 1.8, cap: 'round' });
}
/** A stone that somebody carries. */
export function drawStone(g: Graphics, theme: Theme, cut: boolean): void {
  const { stone, slab } = STONE[theme === THEMES.dark ? 'dark' : 'light'];
  if (cut) g.roundRect(-2.6, -1.5, 5.2, 3, 0.5).fill(stone).roundRect(-2.6, -1.9, 5.2, 2.4, 0.5).fill(slab); else g.ellipse(0, 0, 2.1, 1.6).fill(stone).ellipse(-0.4, -0.5, 1.2, 0.7).fill(slab);
}
