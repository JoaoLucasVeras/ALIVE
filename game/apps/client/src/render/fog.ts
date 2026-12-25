import { Container, Graphics } from 'pixi.js';
import type { Theme } from '../theme.ts';
import type { Camera } from './camera.ts';
import { centre, corners, RADIUS } from './map-units.ts';
import type { Piece } from './pieces.ts';
import { cutIntoPieces, isOnScreen } from './pieces.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';

const PIECE = { cols: 8, rows: 8 };

/**
 * The fog over a map. A real world is almost all fog, thousands of regions of it, so it is drawn in
 * pieces and only the pieces on the screen are shown.
 */
export class Fog {
  readonly root = new Container();
  #pieces: { piece: Piece<SampleRegion>; draw: Graphics }[];

  constructor(map: SampleMap) {
    this.#pieces = cutIntoPieces(map.regions, PIECE).map((piece) => ({
      piece,
      draw: this.root.addChild(new Graphics()),
    }));
  }

  paint(theme: Theme): void {
    for (const { piece, draw } of this.#pieces) drawFog(draw.clear(), piece.regions, theme);
  }

  /** Takes a map with other fog, and draws the pieces again where it is different. */
  update(map: SampleMap, theme: Theme): void {
    cutIntoPieces(map.regions, PIECE).forEach((piece, i) => {
      const old = this.#pieces[i];
      if (!old) return;
      const same = piece.regions.every(({ fog }, k) => fog === old.piece.regions[k]?.fog);
      old.piece = piece;
      if (!same) drawFog(old.draw.clear(), piece.regions, theme);
    });
  }

  /** Shows the pieces that the camera can see. */
  follow(camera: Camera): void {
    for (const { piece, draw } of this.#pieces) draw.visible = isOnScreen(piece, camera);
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
