import type { Cell } from '@alive/hex';
import { BufferImageSource, Matrix, Rectangle, Texture } from 'pixi.js';
import type { Theme } from '../theme.ts';
import type { Terrain } from './sample-map.ts';
import type { Climate, Shade } from './season-colours.ts';
import { CLIMATES, shadeAt, SHADES, themeName } from './season-colours.ts';
import type { SeasonMoment } from './season.ts';
import { ALWAYS_SUMMER } from './season.ts';

/** What a shape is filled or a line is drawn with. */
export interface Ink {
  texture: Texture;
  matrix: Matrix;
  textureSpace: 'global';
}
/** Shrinks the whole map into the middle of one pixel. */
const INTO_A_PIXEL = new Matrix(1e7, 0, 0, 1e7, -0.5e7, -0.5e7);

/**
 * All the colours of the ground in one tiny picture, a pixel for each. The land is filled from it, so
 * a season or a theme colours the whole world by changing that picture, and no land is drawn again.
 */
export class GroundPalette {
  #pixels = new Uint8Array(SHADES.length * CLIMATES.length * 4);
  #source: BufferImageSource;
  #inks: ReadonlyMap<string, Ink>;

  constructor(theme: Theme, moment: SeasonMoment = ALWAYS_SUMMER) {
    this.#mix(theme, moment);
    this.#source = new BufferImageSource({
      resource: this.#pixels,
      width: SHADES.length,
      height: CLIMATES.length,
      format: 'rgba8unorm',
      scaleMode: 'nearest',
    });
    this.#inks = new Map(
      CLIMATES.flatMap((climate, row) =>
        SHADES.map((shade, col) => {
          const frame = new Rectangle(col, row, 1, 1);
          const texture = new Texture({ source: this.#source, frame });
          return [
            `${climate} ${shade}`,
            { texture, matrix: INTO_A_PIXEL, textureSpace: 'global' },
          ] as const;
        }),
      ),
    );
  }

  ink(shade: Shade, climate: Climate = 'mild'): Ink {
    const ink = this.#inks.get(`${climate} ${shade}`);
    if (!ink) throw new Error(`There is no colour for ${climate} ${shade}`);
    return ink;
  }

  paint(theme: Theme, moment: SeasonMoment): void {
    this.#mix(theme, moment);
    this.#source.update();
  }

  #mix(theme: Theme, moment: SeasonMoment): void {
    let at = 0;
    for (const climate of CLIMATES) {
      for (const shade of SHADES) {
        const colour = Number.parseInt(
          shadeAt(shade, climate, moment, themeName(theme)).slice(1),
          16,
        );
        this.#pixels.set([colour >> 16, (colour >> 8) & 255, colour & 255, 255], at);
        at += 4;
      }
    }
  }
}

/** Three kinds of ground have a second shade, in every third region. */
export function shadeOf({ col, row }: Cell, terrain: Terrain): Shade {
  const second = (col + row) % 3 === 0;
  if (second && (terrain === 'plains' || terrain === 'desert' || terrain === 'tundra')) {
    return `${terrain}2`;
  }
  return terrain;
}
