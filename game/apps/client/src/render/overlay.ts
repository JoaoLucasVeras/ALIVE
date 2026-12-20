import type { Point } from '@alive/hex';
import { neighbours } from '@alive/hex';
import type { Graphics } from 'pixi.js';
import type { Theme } from '../theme.ts';
import { centre, corners, RADIUS } from './map-units.ts';
import type { SampleMap } from './sample-map.ts';
import { cellKey } from './sample-map.ts';

export const civColours = (theme: Theme): [string, string, string] => [
  theme.accent,
  theme.rival,
  theme.rival2,
];

/** Who holds what, the contested land between them, and the fog. Drawn over the land. */
export function drawOverlay(draw: Graphics, map: SampleMap, theme: Theme, far: boolean): void {
  const colours = civColours(theme);
  const owners = new Map(map.regions.map(({ cell, owner }) => [cellKey(cell), owner]));
  for (const { cell, owner } of map.regions) {
    if (owner === 'contested') {
      stripes(corners(cell), centre(cell)).forEach(({ shape, odd }) => {
        draw
          .poly(shape)
          .fill({ color: odd ? theme.accent : theme.rival, alpha: far ? 0.45 : 0.22 });
      });
    } else if (owner !== undefined) {
      const color = colours[owner] ?? theme.accent;
      draw.poly(corners(cell)).fill({ color, alpha: far ? 0.38 : 0.1 });
      const inner = corners(cell, RADIUS - 2);
      neighbours(cell).forEach((next, edge) => {
        const key = cellKey(next);
        if (owners.has(key) && owners.get(key) === owner) return;
        const from = inner[edge] as Point;
        const to = inner[(edge + 1) % 6] as Point;
        draw.moveTo(from.x, from.y).lineTo(to.x, to.y);
        draw.stroke({ color, width: far ? 5 : 3, cap: 'round' });
      });
    }
  }
  if (map.meter) {
    const meter = centre(map.meter);
    draw.rect(meter.x - 26, meter.y + 26, 52, 8).fill(theme.labelHalo);
    draw.rect(meter.x - 25, meter.y + 27, 29, 6).fill(theme.accent);
    draw.rect(meter.x + 4, meter.y + 27, 21, 6).fill(theme.rival);
  }

  for (const { cell, fog } of map.regions) {
    if (fog === 'clear') continue;
    const alpha = fog === 'hidden' ? 1 : 0.62;
    draw.poly(corners(cell, RADIUS + 0.8)).fill({ color: theme.fog, alpha });
    if (fog !== 'hidden') continue;
    const { x, y } = centre(cell);
    draw
      .beginPath()
      .arc(x - 14, y + 6, 14, 3.4, 5.6)
      .arc(x + 10, y, 16, 3.6, 6);
    draw.stroke({ color: theme.fog2, width: 2, cap: 'round', join: 'round' });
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
