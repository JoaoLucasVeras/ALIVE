import type { Point } from '@alive/hex';
import { neighbours } from '@alive/hex';
import type { Graphics } from 'pixi.js';
import { luckOf } from './dress.ts';
import { centre, HEX_WIDTH } from './map-units.ts';
import type { SampleRegion } from './sample-map.ts';

/** How far cracks keep from the middle of a river. */
const FROM_RIVER = 13;
/** Rows lie closer together than columns. */
const FLAT = 0.82;
/** How far from its middle a region reaches at most. */
const AROUND = 60;

interface Net {
  /** How wide its cells are. */
  gap: number;
  width: number;
  /** How many of the borders are cracks. */
  share: number;
}
export const NEAR_CRACKS: Net = { gap: 19, width: 0.9, share: 0.56 };
export const FAR_CRACKS: Net = { gap: 38, width: 2.2, share: 0.7 };

const middleOf = (...points: Point[]): Point => ({
  x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
  y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
});

/**
 * Cracks follow the borders of a loose net of cells that lies over the whole map, so they run on from
 * region to region. They are white, for the layer's tint to colour.
 */
export function drawCracks(
  draw: Graphics,
  regions: Iterable<SampleRegion>,
  toRiver: (at: Point) => number,
  { gap, width, share }: Net,
): void {
  const rows = gap * FLAT;
  const at = (c: number, r: number): Point => ({
    x: (c + (r & 1) * 0.5 + (luckOf(c, r, gap) - 0.5) * 0.7) * gap,
    y: (r + (luckOf(c, r, gap + 1) - 0.5) * 0.7) * rows,
  });
  let any = false;
  for (const { terrain, cell } of regions) {
    if (terrain === 'mountain') continue;
    const { x, y } = centre(cell);
    const isInside = (p: Point): boolean =>
      neighbours(cell).every((_, edge) => {
        const turn = (edge * Math.PI) / 3;
        return (p.x - x) * Math.cos(turn) + (p.y - y) * Math.sin(turn) <= HEX_WIDTH / 2;
      });
    const few = share * (terrain === 'forest' ? 0.55 : 1);
    for (let r = Math.floor((y - AROUND) / rows); r <= (y + AROUND) / rows; r++) {
      for (let c = Math.floor((x - AROUND) / gap) - 1; c <= (x + AROUND) / gap; c++) {
        const odd = r & 1;
        const [here, right, low] = [at(c, r), at(c + 1, r), at(c + odd, r + 1)];
        const from = middleOf(here, right, low);
        if (!isInside(from)) continue;
        const ends = [
          middleOf(here, right, at(c + odd, r - 1)),
          middleOf(here, low, at(c + odd - 1, r + 1)),
          middleOf(right, low, at(c + odd + 1, r + 1)),
        ];
        for (const [k, to] of ends.entries()) {
          if (luckOf(c * 3 + k, r, gap + 2) > few) continue;
          if (toRiver(from) < FROM_RIVER || toRiver(to) < FROM_RIVER) continue;
          // Cracks break off before they meet, and bend a little.
          const end = luckOf(c, r * 3 + k, gap + 3) > 0.45 ? 1 : 0.6;
          const bend = (luckOf(c + k, r, gap + 4) - 0.5) * gap * 0.3;
          any = true;
          draw
            .moveTo(from.x, from.y)
            .lineTo((from.x + to.x) / 2 + bend, (from.y + to.y) / 2 - bend)
            .lineTo(from.x + (to.x - from.x) * end, from.y + (to.y - from.y) * end);
        }
      }
    }
  }
  if (any) draw.stroke({ color: '#ffffff', width, cap: 'round', join: 'round' });
}
