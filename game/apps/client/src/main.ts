// Lets PixiJS run on sites that do not allow code built from text.
import 'pixi.js/unsafe-eval';
import { LAND_SHAPES, MAP_SIZES } from '@alive/mapgen';
import type { WebGLRenderer } from 'pixi.js';
import { Application } from 'pixi.js';
import { showOnlySmallMap, showPanels } from './panels/app.tsx';
import type { MapControl } from './panels/small-map.tsx';
import { connectCameraInput } from './render/camera-input.ts';
import { Camera } from './render/camera.ts';
import { addFrameStats } from './render/frame-stats.ts';
import { MapView } from './render/map-view.ts';
import { knownMap } from './render/known-map.ts';
import type { SampleMap } from './render/sample-map.ts';
import { campMap, townsMap } from './render/sample-map.ts';
import { pointOnSmallMap, SmallMap } from './render/small-map.ts';
import { createAtlas } from './render/sprites/atlas.ts';
import { MockSession } from './session/mock-session.ts';
import { LiveSession } from './session/live-session.ts';
import type { SessionView } from './session/session-view.ts';
import { WorkerSession } from './session/worker-session.ts';
import { currentThemeName, onThemeChange, shareWithStyles, THEMES } from './theme.ts';

interface Game {
  map: SampleMap;
  /** The towns are only a picture for now, so they have no game and no panels. */
  session?: SessionView;
  /** Calls back when the player's people learns more of the land. */
  onNewLand?: (show: (map: SampleMap) => void) => void;
  /** For the box behind F3. */
  about: string;
}

/**
 * A new world, unless the address asks for something else: `?world=7` for the world with that
 * number, `?sample` for the mockup's camp with its made-up game, `?towns` for the mockup's towns,
 * `?land=7` for all the land of that world without a game, also with `&size=large`,
 * `&shape=islands`, `&wood=40` for forests that are cut, or `&peoples` for made-up countries with
 * `&fog` over what the first of them does not see, or `?grid=25x18` for a larger test map.
 */
async function chosenGame(): Promise<Game> {
  const asked = new URLSearchParams(location.search);
  const [, cols, rows] = /^(\d{1,2})x(\d{1,2})$/.exec(asked.get('grid') ?? '') ?? [];
  if (Number(cols) && Number(rows)) {
    return { map: townsMap({ cols: Number(cols), rows: Number(rows) }), about: 'test map' };
  }
  if (asked.has('towns')) return { map: townsMap(), about: 'sample towns' };
  if (asked.has('sample')) {
    return { map: campMap(), session: MockSession.start(), about: 'sample camp' };
  }
  const land = asked.get('land') ?? '';
  if (/^\d{1,9}$/.test(land)) {
    const { wholeLand } = await import('./render/whole-land.ts');
    const size = MAP_SIZES.find((name) => name === asked.get('size'));
    const shape = LAND_SHAPES.find((name) => name === asked.get('shape'));
    const [, percent = '100'] = /^(\d{1,3})$/.exec(asked.get('wood') ?? '') ?? [];
    const settings = { ...(size && { size }), ...(shape && { shape }) };
    const map = wholeLand(Number(land), settings, {
      wood: Number(percent) / 100,
      peoples: asked.has('peoples'),
      fog: asked.has('fog'),
    });
    return { map, about: `land ${land}` };
  }
  const number = asked.get('world') ?? '';
  const seed = /^\d{1,9}$/.test(number) ? Number(number) : Math.floor(Math.random() * WORLDS);
  // Rivals come with a later version, so nobody else plays yet.
  const world = await WorkerSession.start({ seed, civilisations: 1 });
  const session = new LiveSession(world);
  const known = (): SampleMap => knownMap(world.getState(), session.getState().civ);
  return {
    map: known(),
    session,
    onNewLand: (show) =>
      void world.subscribe(({ regions }) => {
        if (regions) show(known());
      }),
    about: `world ${seed}`,
  };
}
/** How many worlds to pick from when the address names none. */
const WORLDS = 1_000_000;

/** Above 2, sharper pixels cost a lot and are hard to see. */
const sharpness = (): number => Math.min(2, devicePixelRatio || 1);

const FONTS =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600&display=swap';

/** Loads the mockup's fonts. The map does not wait for them, as a slow network can take seconds. */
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

/** What the three zoom buttons do. */
const LEVEL_ZOOMS = { Strategic: 0.42, Regional: 0.9, Close: 1.8 };

async function start(place: HTMLElement, panels: HTMLElement, game: Game): Promise<void> {
  const { map, session, onNewLand, about } = game;
  let theme = THEMES[currentThemeName()];
  shareWithStyles(theme);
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
  const view = new MapView(map, atlas, theme, sharpness());
  app.stage.addChild(view.root);

  const camera = new Camera(view.bounds);
  const fit = (): void => camera.resize(app.screen.width, app.screen.height);
  fit();
  const start = (innerWidth <= 860 && map.phoneStart) || map.start;
  camera.zoomTo(start.zoom);
  camera.lookAt(start.x, start.y);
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

  /** The map as it is now. */
  let shown = map;
  let smallMap: SmallMap | undefined;
  const control: MapControl = {
    showOn: (canvas) => void (smallMap = new SmallMap(canvas, shown, atlas, theme)),
    goTo(across, down, dragged) {
      const { x, y } = pointOnSmallMap(map, across, down);
      if (!dragged) return camera.glideTo(x, y);
      camera.stopGlide();
      camera.lookAt(x, y);
    },
    level: () => camera.level,
    setLevel(level) {
      camera.stopZoom();
      camera.zoomBy(LEVEL_ZOOMS[level] / camera.zoom);
    },
    onLevelChange: (listener) => camera.onLevelChange(listener),
  };
  if (!session) showOnlySmallMap(panels, control);
  else {
    showPanels(panels, session, control);
    const showHuts = (): void => view.showHuts(session.getState().settlement?.huts ?? [0, 0]);
    session.subscribe(showHuts);
    showHuts();
  }

  onNewLand?.((known) => {
    shown = known;
    view.update(known);
    smallMap?.update(known);
  });

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const followCalm = (): void => void (camera.smooth = !calm.matches);
  followCalm();
  calm.addEventListener('change', followCalm);

  onThemeChange((name) => {
    theme = THEMES[name];
    shareWithStyles(theme);
    app.renderer.background.color = theme.fog;
    atlas.paint(theme);
    smallMap?.paint(theme);
    view.paint(theme, sharpness());
  });
  // The names are drawn again once their letters have arrived.
  void loadFonts().then(() => view.paint(theme, sharpness()));

  const moveCamera = connectCameraInput(place, camera);
  app.ticker.add((ticker) => {
    moveCamera(ticker.elapsedMS / 1000);
    const { speed, decision } = session?.getState() ?? { speed: 1 };
    const pace = decision ? 0 : speed;
    if (camera.smooth && pace > 0) view.animate(Math.min(0.05, ticker.elapsedMS / 1000) * pace);
    view.follow(camera);
    smallMap?.follow(camera);
  });
  addFrameStats(app, () => `${camera.level}, zoom ${camera.zoom.toFixed(2)}\n${about}`);
}

const place = document.getElementById('game');
const panels = document.getElementById('panels');
if (place && panels) {
  const fail = (what: string) => (error: unknown) => {
    console.error(error);
    place.className = 'problem';
    place.textContent = what;
  };
  chosenGame().then(
    (game) =>
      start(place, panels, game).catch(
        fail('The map could not start. ALIVE needs a browser with WebGL 2 turned on.'),
      ),
    fail('The world could not be made. Load the page again to try another one.'),
  );
}
