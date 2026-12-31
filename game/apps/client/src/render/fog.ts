import type { Cell } from '@alive/hex';
import { Container, Graphics } from 'pixi.js';
import type { Theme } from '../theme.ts';
import type { Camera } from './camera.ts';
import { centre, corners, RADIUS } from './map-units.ts';
import type { Piece, RedrawsInPieces } from './pieces.ts';
import { cutIntoPieces, isOnScreen, refill } from './pieces.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';

const PIECE = { cols: 8, rows: 8 };
/** From this far away a few large clouds take the place of the small ones, as in mockup 0.2. */
const LARGE_CLOUDS = 0.33;
/** How strongly land that nobody sees today is covered. */
const DIMMED = 0.62;

interface FogPiece {
  piece: Piece<SampleRegion>;
  /** Its fog changed since it was drawn. */
  stale: boolean;
  cover: Graphics;
  clouds: Graphics;
  large: Graphics;
}

/**
 * The fog over a map. A real world is almost all fog, thousands of regions of it, so it is drawn in
 * pieces and only the pieces on the screen are shown.
 */
export class Fog implements RedrawsInPieces {
  readonly root = new Container();
  #pieces: FogPiece[];
  #theme: Theme;
  /** Clouds lie over all covers, as large ones reach into the next piece. */
  #layers = { cover: new Container(), clouds: new Container(), large: new Container() };

  constructor(map: SampleMap, theme: Theme) {
    this.#theme = theme;
    const { cover, clouds, large } = this.#layers;
    this.root.addChild(cover, clouds, large);
    this.#pieces = cutIntoPieces(map.regions, PIECE).map((piece) => ({
      piece,
      stale: false,
      cover: cover.addChild(new Graphics()),
      clouds: clouds.addChild(new Graphics()),
      large: large.addChild(new Graphics()),
    }));
  }

  paint(theme: Theme): void {
    this.#theme = theme;
    for (const piece of this.#pieces) drawFog(piece, theme);
  }

  /** Takes a map with other fog. The pieces where it is different are drawn by `redrawNext`. */
  update(map: SampleMap): void {
    for (const drawn of this.#pieces) {
      const { regions } = drawn.piece;
      refill(drawn.piece, map);
      const same = drawn.piece.regions.every(({ fog }, k) => fog === regions[k]?.fog);
      if (!same) drawn.stale = true;
    }
  }

  redrawNext(): boolean {
    const stale = this.#pieces.filter((piece) => piece.stale);
    const next = stale.find(({ cover }) => cover.visible) ?? stale[0];
    if (next) drawFog(next, this.#theme);
    return next !== undefined;
  }

  /** Shows the pieces that the camera can see. */
  follow(camera: Camera): void {
    const far = camera.zoom < LARGE_CLOUDS;
    this.#layers.clouds.visible = !far;
    this.#layers.large.visible = far;
    for (const { piece, cover, clouds, large } of this.#pieces) {
      cover.visible = clouds.visible = isOnScreen(piece, camera);
      large.visible = isOnScreen(piece, camera, 4 * RADIUS);
    }
  }
}

function drawFog(drawn: FogPiece, theme: Theme): void {
  const { piece, cover, clouds, large } = drawn;
  drawn.stale = false;
  for (const draw of [cover, clouds, large]) draw.clear();
  for (const { cell, fog } of piece.regions) {
    if (fog === 'clear') continue;
    if (fog === 'dimmed') {
      // Exactly its own size: where two overlapped, a line would show.
      cover.poly(corners(cell)).fill({ color: theme.fog, alpha: DIMMED });
      continue;
    }
    cover.poly(corners(cell, RADIUS + 0.8)).fill(theme.fog);
    drawCloud(clouds, cell, 1);
    if ((cell.col + (cell.row >> 2)) % 5 === 0 && cell.row % 4 === 0) drawCloud(large, cell, 4);
  }
  const line = { color: theme.fog2, cap: 'round', join: 'round' } as const;
  clouds.stroke({ ...line, width: 2 });
  large.stroke({ ...line, width: 8 });
}

/** Two bows, the second a little higher. */
function drawCloud(draw: Graphics, cell: Cell, size: number): void {
  const { x, y } = centre(cell);
  bow(draw, x - 14 * size, y + 6 * size, 14 * size, 3.4, 5.6);
  bow(draw, x + 10 * size, y, 16 * size, 3.6, 6);
}

function bow(draw: Graphics, x: number, y: number, radius: number, from: number, to: number): void {
  draw.moveTo(x + radius * Math.cos(from), y + radius * Math.sin(from));
  draw.arc(x, y, radius, from, to);
}
