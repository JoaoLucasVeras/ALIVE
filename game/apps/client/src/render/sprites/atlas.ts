import type { Renderer } from 'pixi.js';
import { Container, Rectangle, RenderTexture, Sprite, Texture, TextureSource } from 'pixi.js';
import type { Theme } from '../../theme.ts';
import { themeName } from '../season-colours.ts';
import type { SeasonMoment, SeasonNumber } from '../season.ts';
import { ALWAYS_SUMMER, sameMoment, SUMMER } from '../season.ts';
import type { SpriteName } from './catalogue.ts';
import { SPRITE_NAMES, SPRITES } from './catalogue.ts';
import { pack } from './pack.ts';
import { Pen } from './pen.ts';
import { drawInSeason, SEASONAL, snowOn } from './seasonal.ts';

/** Pixels per map unit. Sharp at the closest zoom on an ordinary screen. */
export const ATLAS_SCALE = 4;
const ATLAS_WIDTH = 2048;

export interface Atlas {
  textures: Readonly<Record<SpriteName, Texture>>;
  /** All sprites in one texture, for drawing many of them as one shape. */
  whole: Texture;
  /** The same as a picture, always in summer. */
  picture: HTMLCanvasElement;
  /** Draws every sprite again in another theme. Sprites on screen change by themselves. */
  paint(theme: Theme): void;
  /** Shows trees, fields, roofs and all else in a season, or on the way from one to another. */
  showSeason(moment: SeasonMoment): void;
  /** Draws a season ahead of time while `goOn` says so, and tells whether it is ready. */
  prepareSeason(season: SeasonNumber, goOn: () => boolean): boolean;
}

const sizeOf = (name: SpriteName): { width: number; height: number } => {
  const [left, top, right, bottom] = SPRITES[name].box;
  return { width: (right - left) * ATLAS_SCALE, height: (bottom - top) * ATLAS_SCALE };
};
/** What the seasons change lies in a strip at the top, so that only the strip has to change. */
const changing = new Set<SpriteName>(SEASONAL);
const others = SPRITE_NAMES.filter((name) => !changing.has(name));
const strip = pack(SEASONAL.map(sizeOf), ATLAS_WIDTH);
const below = pack(others.map(sizeOf), ATLAS_WIDTH);
const HEIGHT = strip.height + below.height;
const PLACES = new Map<SpriteName, { x: number; y: number }>([
  ...SEASONAL.map((name, i) => [name, strip.places[i] ?? { x: 0, y: 0 }] as const),
  ...others.map((name, i) => {
    const { x, y } = below.places[i] ?? { x: 0, y: 0 };
    return [name, { x, y: y + strip.height }] as const;
  }),
]);
const placeOf = (name: SpriteName): { x: number; y: number } => PLACES.get(name) ?? { x: 0, y: 0 };

function penOn(canvas: HTMLCanvasElement, theme: Theme): Pen {
  // Keeps the drawing in ordinary memory. Copying it back from the graphics card is far slower.
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('This browser cannot draw the sprites');
  return new Pen(context, theme);
}

function drawAt(pen: Pen, name: SpriteName, draw: () => void): void {
  const { x, y } = placeOf(name);
  const [left, top] = SPRITES[name].box;
  const from = [x - left * ATLAS_SCALE, y - top * ATLAS_SCALE] as const;
  pen.c.setTransform(ATLAS_SCALE, 0, 0, ATLAS_SCALE, ...from);
  draw();
}

/** The sprites of one season. They are drawn one by one, so that no picture has to wait for all. */
class Strip {
  readonly canvas = document.createElement('canvas');
  #season: SeasonNumber;
  #pen: Pen;
  #next = 0;
  #texture: Texture | undefined;

  constructor(season: SeasonNumber, theme: Theme) {
    this.#season = season;
    this.canvas.width = ATLAS_WIDTH;
    this.canvas.height = strip.height;
    this.#pen = penOn(this.canvas, theme);
  }

  /** Draws at least one more, and tells whether all are there. */
  draw(goOn: () => boolean): boolean {
    for (let name = SEASONAL[this.#next]; name; name = SEASONAL[this.#next]) {
      this.#drawOne(name);
      this.#next++;
      if (!goOn()) break;
    }
    return this.#next >= SEASONAL.length;
  }

  get texture(): Texture {
    this.draw(() => true);
    return (this.#texture ??= new Texture({
      source: TextureSource.from({ resource: this.canvas, scaleMode: 'nearest' }),
    }));
  }

  destroy(): void {
    this.#texture?.destroy(true);
  }

  #drawOne(name: (typeof SEASONAL)[number]): void {
    const pen = this.#pen;
    const theme = themeName(pen.t);
    const { c } = pen;
    const [{ x, y }, { width, height }] = [placeOf(name), sizeOf(name)];
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.save();
    c.beginPath();
    c.rect(x, y, width, height);
    if (this.#season !== SUMMER) c.clip();
    drawAt(pen, name, () => drawInSeason(pen, name, this.#season, theme));
    c.restore();
    const snow = snowOn(name, this.#season, theme);
    if (snow) coverWithSnow(c, { x, y, width, height }, snow.deep, snow.ink);
  }
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** Snow on everything that faces up: the shape, without the same shape a little lower. */
function coverWithSnow(c: CanvasRenderingContext2D, box: Box, deep: number, ink: string): void {
  const { x, y, width, height } = box;
  const cover = document.createElement('canvas');
  cover.width = width;
  cover.height = height;
  const snow = cover.getContext('2d');
  if (!snow) return;
  const copy = (left: number, top: number): void =>
    snow.drawImage(c.canvas, x, y, width, height, left, top, width, height);
  copy(0, 0);
  snow.globalCompositeOperation = 'destination-out';
  // More than once, so that soft shadows go entirely.
  for (const aside of [0, -2, 2]) copy(aside, Math.round(deep * ATLAS_SCALE));
  snow.globalCompositeOperation = 'source-in';
  snow.fillStyle = ink;
  snow.fillRect(0, 0, width, height);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(cover, x, y);
}

/**
 * The sheet with every sprite. It lives on the graphics card, which mixes two seasons there, so that
 * a step of a season costs next to nothing.
 */
export function createAtlas(theme: Theme, renderer: Renderer): Atlas {
  const picture = document.createElement('canvas');
  const pictureSource = TextureSource.from({ resource: picture, scaleMode: 'nearest' });
  const sheet = RenderTexture.create({
    width: ATLAS_WIDTH,
    height: HEIGHT,
    resolution: 1,
    autoGenerateMipmaps: true, // keeps sprites smooth when zoomed out
    scaleMode: 'linear',
  });
  const textures = Object.fromEntries(
    SPRITE_NAMES.map((name) => {
      const [left, top] = SPRITES[name].box;
      const { width, height } = sizeOf(name);
      const { x, y } = placeOf(name);
      return [
        name,
        new Texture({
          source: sheet.source,
          frame: new Rectangle(x, y, width, height),
          defaultAnchor: {
            x: (-left * ATLAS_SCALE) / width,
            y: (-top * ATLAS_SCALE) / height,
          },
        }),
      ];
    }),
  ) as Record<SpriteName, Texture>;

  let ink = theme;
  let shown = ALWAYS_SUMMER;
  let strips = new Map<SeasonNumber, Strip>();
  const stripOf = (season: SeasonNumber): Strip => {
    let known = strips.get(season);
    if (!known) strips.set(season, (known = new Strip(season, ink)));
    return known;
  };

  const all = new Container();
  all.addChild(new Sprite(new Texture({ source: pictureSource })));
  const seasons = new Container();
  const wipe = new Sprite({ texture: Texture.WHITE, width: ATLAS_WIDTH, height: strip.height });
  wipe.blendMode = 'erase';
  const before = new Sprite({ blendMode: 'add' });
  const after = new Sprite({ blendMode: 'add' });
  seasons.addChild(wipe, before, after);

  const mix = (): void => {
    const { from, to, along } = shown;
    before.visible = along < 1;
    if (before.visible) before.texture = stripOf(from).texture;
    before.alpha = 1 - along;
    after.texture = stripOf(to).texture;
    after.alpha = along;
    renderer.render({ container: seasons, target: sheet, clear: false });
    sheet.source.updateMipmaps();
  };
  const drawAll = (): void => {
    renderer.render({ container: all, target: sheet, clear: true, clearColor: [0, 0, 0, 0] });
    mix();
  };
  const paint = (next: Theme): void => {
    ink = next;
    // Setting the size also wipes the canvas.
    picture.width = ATLAS_WIDTH;
    picture.height = HEIGHT;
    const pen = penOn(picture, next);
    for (const name of SPRITE_NAMES) drawAt(pen, name, () => SPRITES[name].draw(pen));
    pictureSource.update();
    for (const old of strips.values()) old.destroy();
    strips = new Map();
    drawAll();
  };
  paint(theme);
  // What lives only on the graphics card is gone when the browser takes it away and gives it back.
  renderer.canvas.addEventListener?.('webglcontextrestored', () => queueMicrotask(drawAll));

  return {
    textures,
    whole: new Texture({ source: sheet.source }),
    picture,
    paint,
    showSeason(moment) {
      if (sameMoment(moment, shown)) return;
      shown = moment;
      mix();
    },
    prepareSeason: (season, goOn) => stripOf(season).draw(goOn),
  };
}
