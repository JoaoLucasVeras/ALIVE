import { Texture } from 'pixi.js';
import type { Atlas } from './atlas.ts';
import { SPRITE_NAMES } from './catalogue.ts';

/** An atlas without drawings, for tests that run without a screen. */
export const BLANK_ATLAS: Atlas = {
  textures: Object.fromEntries(
    SPRITE_NAMES.map((name) => [name, Texture.WHITE]),
  ) as unknown as Atlas['textures'],
  whole: Texture.WHITE,
  picture: undefined as unknown as HTMLCanvasElement,
  paint: () => undefined,
  showSeason: () => undefined,
  prepareSeason: () => true,
};
