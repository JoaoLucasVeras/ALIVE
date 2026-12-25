import type { Placed } from '../dress.ts';
import type { Atlas } from './atlas.ts';
import { ATLAS_SCALE } from './atlas.ts';

/**
 * The atlas shrunk to the size of the small map. Drawing straight from the large one would skip most
 * of its pixels, and trees would flicker between dark and light.
 */
export class SmallSprites {
  #atlas: Atlas;
  #picture: HTMLCanvasElement;
  /** Pixels of the small picture for each one of the atlas. */
  #part = 1;

  /** `scale` is how many pixels a map unit has where the sprites are drawn. */
  constructor(atlas: Atlas, scale: number) {
    this.#atlas = atlas;
    this.#picture = atlas.whole.source.resource as HTMLCanvasElement;
    // Halving again and again mixes every pixel in.
    while (this.#part * ATLAS_SCALE > scale * 2) {
      const half = document.createElement('canvas');
      half.width = Math.ceil(this.#picture.width / 2);
      half.height = Math.ceil(this.#picture.height / 2);
      half.getContext('2d')?.drawImage(this.#picture, 0, 0, half.width, half.height);
      this.#picture = half;
      this.#part /= 2;
    }
  }

  draw(c: CanvasRenderingContext2D, { name, x, y, size }: Placed): void {
    const { frame, defaultAnchor } = this.#atlas.textures[name];
    const width = (frame.width / ATLAS_SCALE) * size;
    const height = (frame.height / ATLAS_SCALE) * size;
    c.drawImage(
      this.#picture,
      frame.x * this.#part,
      frame.y * this.#part,
      frame.width * this.#part,
      frame.height * this.#part,
      x - (defaultAnchor?.x ?? 0) * width,
      y - (defaultAnchor?.y ?? 0) * height,
      width,
      height,
    );
  }
}
