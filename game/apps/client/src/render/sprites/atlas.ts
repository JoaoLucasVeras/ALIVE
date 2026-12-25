import { Rectangle, Texture, TextureSource } from 'pixi.js';
import type { Theme } from '../../theme.ts';
import type { SpriteName } from './catalogue.ts';
import { SPRITE_NAMES, SPRITES } from './catalogue.ts';
import { pack } from './pack.ts';
import { Pen } from './pen.ts';

/** Pixels per map unit. Sharp at the closest zoom on an ordinary screen. */
export const ATLAS_SCALE = 4;
const ATLAS_WIDTH = 2048;

export interface Atlas {
  textures: Readonly<Record<SpriteName, Texture>>;
  /** All sprites in one texture, for drawing many of them as one shape. */
  whole: Texture;
  /** Draws every sprite again in another theme. Sprites on screen change by themselves. */
  paint(theme: Theme): void;
}

const layout = pack(
  SPRITE_NAMES.map((name) => {
    const [left, top, right, bottom] = SPRITES[name].box;
    return { width: (right - left) * ATLAS_SCALE, height: (bottom - top) * ATLAS_SCALE };
  }),
  ATLAS_WIDTH,
);

function drawAtlas(canvas: HTMLCanvasElement, theme: Theme): void {
  // Setting the size also wipes the canvas.
  canvas.width = ATLAS_WIDTH;
  canvas.height = layout.height;
  // Keeps the drawing in ordinary memory. Copying it back from the graphics card is far slower.
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('This browser cannot draw the sprites');
  const pen = new Pen(context, theme);
  SPRITE_NAMES.forEach((name, i) => {
    const { box, draw } = SPRITES[name];
    const { x, y } = layout.places[i] ?? { x: 0, y: 0 };
    const left = x - box[0] * ATLAS_SCALE;
    const top = y - box[1] * ATLAS_SCALE;
    context.setTransform(ATLAS_SCALE, 0, 0, ATLAS_SCALE, left, top);
    draw(pen);
  });
}

export function createAtlas(theme: Theme): Atlas {
  const canvas = document.createElement('canvas');
  drawAtlas(canvas, theme);
  const source = TextureSource.from({
    resource: canvas,
    autoGenerateMipmaps: true, // keeps sprites smooth when zoomed out
    scaleMode: 'linear',
  });
  const textures = Object.fromEntries(
    SPRITE_NAMES.map((name, i) => {
      const [left, top, right, bottom] = SPRITES[name].box;
      const { x, y } = layout.places[i] ?? { x: 0, y: 0 };
      const width = right - left;
      const height = bottom - top;
      return [
        name,
        new Texture({
          source,
          frame: new Rectangle(x, y, width * ATLAS_SCALE, height * ATLAS_SCALE),
          defaultAnchor: { x: -left / width, y: -top / height },
        }),
      ];
    }),
  ) as Record<SpriteName, Texture>;
  return {
    textures,
    whole: new Texture({ source }),
    paint(next) {
      drawAtlas(canvas, next);
      source.update();
    },
  };
}
