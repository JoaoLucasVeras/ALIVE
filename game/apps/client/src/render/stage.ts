import type { WebGLRenderer } from 'pixi.js';
import { Application } from 'pixi.js';
import type { Theme } from '../theme.ts';
import { currentThemeName, onThemeChange, shareWithStyles, THEMES } from '../theme.ts';
import type { Atlas } from './sprites/atlas.ts';
import { createAtlas } from './sprites/atlas.ts';

/** Above 2, sharper pixels cost a lot and are hard to see. */
const sharpest = (): number => Math.min(2, devicePixelRatio || 1);

/** The letters most names on the map use, asked for early. They come from `fonts/fonts.css`. */
const LETTERS = ['600 13px "Space Grotesk"', '500 11px Inter'];

/** Where everything is drawn: one canvas, its sprites and the theme, for the opening and the map. */
export class Stage {
  readonly app: Application<WebGLRenderer<HTMLCanvasElement>>;
  readonly atlas: Atlas;
  #theme: Theme;
  readonly #painters = new Set<() => void>();

  static async open(place: HTMLElement): Promise<Stage> {
    const theme = THEMES[currentThemeName()];
    shareWithStyles(theme);
    const app = new Application<WebGLRenderer<HTMLCanvasElement>>();
    await app.init({
      preference: 'webgl',
      background: theme.fog,
      resizeTo: place,
      resolution: sharpest(),
      autoDensity: true,
      antialias: true,
    });
    place.append(app.canvas);
    return new Stage(app, theme);
  }

  private constructor(app: Stage['app'], theme: Theme) {
    this.app = app;
    this.atlas = createAtlas(theme, app.renderer);
    this.#theme = theme;
    onThemeChange((name) => {
      this.#theme = THEMES[name];
      shareWithStyles(this.#theme);
      app.renderer.background.color = this.#theme.fog;
      this.atlas.paint(this.#theme);
      this.#paint();
    });
    addEventListener('resize', () => {
      // Moving to another screen or zooming the page can change the sharpness.
      if (app.renderer.resolution === sharpest()) return;
      app.renderer.resolution = sharpest();
      app.resize();
      this.#paint();
    });
    // The names are drawn again whenever letters have arrived: a typed name can need more of them.
    document.fonts.addEventListener('loadingdone', () => this.#paint());
    void Promise.allSettled(LETTERS.map((font) => document.fonts.load(font)));
  }

  get theme(): Theme {
    return this.#theme;
  }

  get sharpness(): number {
    return this.app.renderer.resolution;
  }

  /**
   * Calls back whenever everything must be drawn again: in another theme or sharpness, or with the
   * right letters. Returns a function that stops it.
   */
  onPaint(painter: () => void): () => void {
    this.#painters.add(painter);
    return () => this.#painters.delete(painter);
  }

  #paint(): void {
    for (const paint of this.#painters) paint();
  }
}
