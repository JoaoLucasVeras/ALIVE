import type { Point } from '@alive/hex';
import type { Graphics } from 'pixi.js';
import type { Theme } from '../theme.ts';
import { centre, corners, RADIUS } from './map-units.ts';
import type { SampleMap } from './sample-map.ts';

/**
 * Contested land between two peoples, and the meter of who is winning it, as the mockup's towns have
 * them. Drawn over the land, and under the fog.
 */
export function drawContested(draw: Graphics, map: SampleMap, theme: Theme, far: boolean): void {
  for (const { cell, owner } of map.regions) {
    if (owner !== 'contested') continue;
    stripes(corners(cell), centre(cell)).forEach(({ shape, odd }) => {
      draw.poly(shape).fill({ color: odd ? theme.accent : theme.rival, alpha: far ? 0.45 : 0.22 });
    });
  }
  if (map.meter) {
    const meter = centre(map.meter);
    draw.rect(meter.x - 26, meter.y + 26, 52, 8).fill(theme.labelHalo);
    draw.rect(meter.x - 25, meter.y + 27, 29, 6).fill(theme.accent);
    draw.rect(meter.x + 4, meter.y + 27, 21, 6).fill(theme.rival);
  }
}

/** Slanted stripes 6 wide, 14 apart, cut to the shape of the hex. */
function stripes(hex: Point[], middle: Point): { shape: Point[]; odd: boolean }[] {
  const half = 3 * Math.SQRT2;
  const result: { shape: Point[]; odd: boolean }[] = [];
  for (let k = -8; k < 8; k++) {
    // Along a stripe, x - y stays the same.
    const line = middle.x - middle.y + RADIUS + k * 14;
    const above = cut(hex, ({ x, y }) => x - y - (line - half));
    const shape = cut(above, ({ x, y }) => line + half - (x - y));
    if (shape.length > 2) result.push({ shape, odd: k % 2 !== 0 });
  }
  return result;
}

/** The part of a shape where `inside` is above zero. */
function cut(shape: Point[], inside: (point: Point) => number): Point[] {
  return shape.flatMap((point, i) => {
    const next = shape[(i + 1) % shape.length] as Point;
    const a = inside(point);
    const b = inside(next);
    const kept = a >= 0 ? [point] : [];
    if (a >= 0 === b >= 0) return kept;
    const t = a / (a - b);
    return [...kept, { x: point.x + (next.x - point.x) * t, y: point.y + (next.y - point.y) * t }];
  });
}
