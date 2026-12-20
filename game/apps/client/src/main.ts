// Lets PixiJS run on sites that do not allow code built from text.
import 'pixi.js/unsafe-eval';
import type { WebGLRenderer } from 'pixi.js';
import { Application } from 'pixi.js';
import { connectCameraInput } from './render/camera-input.ts';
import { Camera } from './render/camera.ts';
import { addFrameStats } from './render/frame-stats.ts';
import { MapView } from './render/map-view.ts';
import type { SampleMap } from './render/sample-map.ts';
import { campMap, townsMap } from './render/sample-map.ts';
import { createAtlas } from './render/sprites/atlas.ts';
import { currentThemeName, onThemeChange, THEMES } from './theme.ts';

/** The camp, unless the address asks for `?towns`, or for a larger test map with `?grid=25x18`. */
function chosenMap(): SampleMap {
  const asked = new URLSearchParams(location.search);
  const [, cols, rows] = /^(\d{1,2})x(\d{1,2})$/.exec(asked.get('grid') ?? '') ?? [];
  if (Number(cols) && Number(rows)) return townsMap({ cols: Number(cols), rows: Number(rows) });
  return asked.has('towns') ? townsMap() : campMap();
}

/** Above 2, sharper pixels cost a lot and are hard to see. */
const sharpness = (): number => Math.min(2, devicePixelRatio || 1);

const loadFonts = (): Promise<unknown> =>
  Promise.allSettled(
    ['600 13px "Space Grotesk"', '500 11px Inter', '600 7px Inter'].map((font) =>
      document.fonts.load(font),
    ),
  );

async function start(place: HTMLElement): Promise<void> {
  let theme = THEMES[currentThemeName()];
  const app = new Application<WebGLRenderer<HTMLCanvasElement>>();
  await app.init({
    preference: 'webgl',
    background: theme.fog,
    resizeTo: place,
    resolution: sharpness(),
    autoDensity: true,
    antialias: true,
  });
  place.append(app.canvas);

  const atlas = createAtlas(theme);
  const map = chosenMap();
  const view = new MapView(map, atlas, theme, sharpness());
  app.stage.addChild(view.root);

  const camera = new Camera(view.bounds);
  const fit = (): void => camera.resize(app.screen.width, app.screen.height);
  fit();
  camera.zoomTo(map.start.zoom);
  camera.lookAt(map.start.x, map.start.y);
  view.showLevel(camera.level);
  camera.onLevelChange((level) => view.showLevel(level));
  app.renderer.on('resize', fit);
  addEventListener('resize', () => {
    // Moving to another screen or zooming the page can change the sharpness.
    if (app.renderer.resolution === sharpness()) return;
    app.renderer.resolution = sharpness();
    app.resize();
    view.paint(theme, sharpness());
  });

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const followCalm = (): void => void (camera.smooth = !calm.matches);
  followCalm();
  calm.addEventListener('change', followCalm);

  onThemeChange((name) => {
    theme = THEMES[name];
    app.renderer.background.color = theme.fog;
    atlas.paint(theme);
    view.paint(theme, sharpness());
  });
  // The names are drawn again once their letters have arrived.
  void loadFonts().then(() => view.paint(theme, sharpness()));

  const moveCamera = connectCameraInput(place, camera);
  app.ticker.add((ticker) => {
    moveCamera(ticker.elapsedMS / 1000);
    if (camera.smooth) view.animate(Math.min(0.05, ticker.elapsedMS / 1000));
    view.follow(camera);
  });
  addFrameStats(app, () => `${camera.level}, zoom ${camera.zoom.toFixed(2)}`);
}

const place = document.getElementById('game');
if (place) {
  start(place).catch((error: unknown) => {
    console.error(error);
    place.className = 'problem';
    place.textContent = 'The map could not start. ALIVE needs a browser with WebGL 2 turned on.';
  });
}
