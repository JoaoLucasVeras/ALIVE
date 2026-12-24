import { Container, Graphics } from 'pixi.js';
import type { Theme } from '../theme.ts';
import type { Camera } from './camera.ts';
import { centre, corners, HEX_WIDTH, RADIUS } from './map-units.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';

/** A piece of fog is this many regions wide and high. */
const PIECE = 8;

interface Piece {
  regions: SampleRegion[];
  draw: Graphics;
  left: number;
  top: number;
}

/**
 * The fog over a map. A real world is almost all fog, thousands of regions of it, so it is drawn in
 * pieces and only the pieces on the screen are shown.
 */
export class Fog {
  readonly root = new Container();
  #pieces: Piece[];

  constructor(map: SampleMap) {
    const pieces = new Map<string, Piece>();
    for (const region of map.regions) {
      if (region.fog === 'clear') continue;
      const col = Math.floor(region.cell.col / PIECE) * PIECE;
      const row = Math.floor(region.cell.row / PIECE) * PIECE;
      const key = `${col},${row}`;
      let piece = pieces.get(key);
      if (!piece) {
        const { x, y } = centre({ col, row });
        const draw = this.root.addChild(new Graphics());
        // Every second row begins half a hex to the right, and is counted in the width below.
        piece = { regions: [], draw, left: x - HEX_WIDTH, top: y - RADIUS - 1 };
        pieces.set(key, piece);
      }
      piece.regions.push(region);
    }
    this.#pieces = [...pieces.values()];
  }

  paint(theme: Theme): void {
    for (const { regions, draw } of this.#pieces) drawFog(draw.clear(), regions, theme);
  }

  /** Shows the pieces that the camera can see. */
  follow({ x, y, zoom, width, height }: Camera): void {
    const [across, down] = [width / 2 / zoom, height / 2 / zoom];
    for (const { draw, left, top } of this.#pieces) {
      draw.visible =
        left < x + across &&
        left + (PIECE + 2) * HEX_WIDTH > x - across &&
        top < y + down &&
        top + (PIECE + 1) * 1.5 * RADIUS > y - down;
    }
  }
}

function drawFog(draw: Graphics, regions: readonly SampleRegion[], theme: Theme): void {
  for (const { cell, fog } of regions) {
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
