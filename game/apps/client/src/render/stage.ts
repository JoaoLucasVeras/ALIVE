import type { WebGLRenderer } from 'pixi.js';
import { Application } from 'pixi.js';
import type { Theme } from '../theme.ts';
import { currentThemeName, onThemeChange, shareWithStyles, THEMES } from '../theme.ts';
import type { Atlas } from './sprites/atlas.ts';
import { createAtlas } from './sprites/atlas.ts';

/** Above 2, sharper pixels cost a lot and are hard to see. */
const sharpest = (): number => Math.min(2, devicePixelRatio || 1);

const FONTS =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600&display=swap';

/** Loads the mockup's fonts. Nothing waits for them, as a slow network can take seconds. */
async function loadFonts(): Promise<void> {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = FONTS;
  const loaded = new Promise((resolve) => {
    link.onload = link.onerror = resolve;
  });
  document.head.append(link);
  await loaded;
  const needed = ['600 13px "Space Grotesk"', '500 11px Inter', '600 7px Inter'];
  await Promise.allSettled(needed.map((font) => document.fonts.load(font)));
}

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
    this.atlas = createAtlas(theme);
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
    // The names are drawn again once their letters have arrived.
    void loadFonts().then(() => this.#paint());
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
