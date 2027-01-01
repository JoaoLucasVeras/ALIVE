// Lets PixiJS run on sites that do not allow code built from text.
import 'pixi.js/unsafe-eval';
import type { Ticker } from 'pixi.js';
import { idToCell } from '@alive/hex';
import { LAND_SHAPES, MAP_SIZES } from '@alive/mapgen';
import type { Speed, WorldSettings } from '@alive/sim';
import { TICKS_PER_DAY } from '@alive/sim';
import { clearPanels, showOnlySmallMap, showPanels } from './panels/app.tsx';
import { showNewGame } from './panels/new-game.tsx';
import type { MapControl } from './panels/small-map.tsx';
import type { LoadGame } from './panels/saves-screen.tsx';
import { NotSavedFirst } from './panels/saves-screen.tsx';
import { showStory } from './panels/story.tsx';
import { newestSave, showWelcomeBack } from './panels/welcome-back.tsx';
import { connectCameraInput } from './render/camera-input.ts';
import { Camera } from './render/camera.ts';
import { addFrameStats } from './render/frame-stats.ts';
import { MapNews } from './render/map-news.ts';
import { MapView } from './render/map-view.ts';
import { BELOW_CAMP, KnownMap } from './render/known-map.ts';
import { centre, RADIUS } from './render/map-units.ts';
import { connectPointing } from './render/pointing.ts';
import type { SampleMap } from './render/sample-map.ts';
import { campMap, townsMap } from './render/sample-map.ts';
import { pointOnSmallMap, SmallMap } from './render/small-map.ts';
import { Stage } from './render/stage.ts';
import type { RevealedMap } from './render/opening-scene.ts';
import { OpeningScene } from './render/opening-scene.ts';
import type { KeptScreen, View } from './session/game-keeper.ts';
import { GameKeeper, messageOf, newMark } from './session/game-keeper.ts';
import { lastGame, rememberGame } from './session/last-game.ts';
import type { NewGame } from './session/new-game.ts';
import { gameFrom, OPEN_NOW, randomWorld, worldSettings } from './session/new-game.ts';
import { MockSession } from './session/mock-session.ts';
import { LiveSession } from './session/live-session.ts';
import { pickAt, pickedLand, Selection } from './session/selection.ts';
import type { SessionView } from './session/session-view.ts';
import { LeftBehind } from './session/left-behind.ts';
import { SaveShelf } from './session/save-shelf.ts';
import { openSaveStore } from './session/save-store.ts';
import { Story } from './session/story.ts';
import { WorkerSession } from './session/worker-session.ts';

interface Game {
  map: SampleMap;
  /** The towns are only a picture for now, so they have no game and no panels. */
  session?: SessionView;
  /** Calls back when something on the map looks different. */
  onMapChange?: (show: (map: SampleMap) => void) => void;
  /** Days since the game began, whole or not. Land without a game has no seasons. */
  days?: () => number;
  /** How fast it goes on once it is shown, for a game that was loaded. */
  speed?: Speed;
  /** For the box behind F3. */
  about: string;
  /** The map as the opening story left it on the screen. */
  shown?: RevealedMap | undefined;
}

/** A game with a world of its own. */
interface WorldGame extends Game {
  session: LiveSession;
  world: WorkerSession;
  /** What was kept of the screen, for a game that was loaded. */
  kept?: KeptScreen | undefined;
}

/** The saves in this browser, and the last one of a page that was closed. */
interface Saves {
  shelf: SaveShelf;
  left: LeftBehind;
}

/**
 * The game the address asks for, without the screens before it: `?world=7` for the usual world with
 * that number, `?sample` for the mockup's camp with its made-up game, `?towns` for the mockup's towns,
 * `?land=7` for all the land of that world without a game, also with `&size=large`,
 * `&shape=islands`, `&wood=40` for forests that are cut, or `&peoples` for made-up countries with
 * `&fog` over what the first of them does not see, or `?grid=25x18` for a larger test map.
 */
async function askedGame(): Promise<Game | undefined> {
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
  if (/^\d{1,9}$/.test(number)) return newWorld({ seed: Number(number), civilisations: 1 });
  return undefined;
}

/** Starts a world with these settings. With `waits`, time does not pass until the game begins. */
async function newWorld(settings: WorldSettings, waits = false): Promise<WorldGame> {
  const world = await WorkerSession.start(settings, { speed: waits ? 0 : 1 });
  return gameOf(world, `world ${settings.seed}`);
}

/**
 * Opens a save. Time does not pass until the map is there. Whoever goes back to an older save leaves
 * the newer ones as they are: what they do from there is another course of the game.
 */
async function savedWorld(
  from: Parameters<LoadGame>[0],
  { shelf }: Saves,
  playing?: GameKeeper,
): Promise<WorldGame> {
  const file = from instanceof Uint8Array ? from : await shelf.file(from.id);
  let world: WorkerSession;
  try {
    world = await WorkerSession.load(file, { speed: 0 });
  } catch (error) {
    if (!(from instanceof Uint8Array)) shelf.refuse(from.id, error);
    throw error;
  }
  const kept = world.kept as KeptScreen | undefined;
  if (!kept) return { ...gameOf(world, 'loaded world'), speed: 1 };
  const newest = shelf.list.find(({ game }) => game === kept.game);
  const goesOn =
    !(from instanceof Uint8Array) && newest?.id === from.id && playing?.game !== kept.game;
  const course = goesOn ? kept.course : newMark();
  return { ...gameOf(world, 'loaded world', { ...kept, course }), speed: kept.speed };
}

function gameOf(world: WorkerSession, about: string, kept?: KeptScreen): WorldGame {
  const session = new LiveSession(world, kept?.panels);
  const known = new KnownMap(world.getState(), session.getState().civ);
  return {
    map: known.map,
    session,
    world,
    kept,
    onMapChange: (show) =>
      void world.subscribe(() => {
        const next = known.update(world.getState());
        if (next) show(next);
      }),
    days: () => world.getState().tick / TICKS_PER_DAY,
    about,
  };
}

/** Lets the player set up a game, tells the opening story, and makes its world. */
function setUpGame(
  stage: Stage,
  place: HTMLElement,
  panels: HTMLElement,
  saves: Saves,
): Promise<Game> {
  const scene = new OpeningScene(stage, place);
  return new Promise((resolve) => {
    const load: LoadGame = async (from) => {
      const game = await savedWorld(from, saves);
      scene.close();
      resolve(game);
    };
    const shown = { shelf: saves.shelf, load };
    const choose = (first: NewGame, failed: boolean): void =>
      showNewGame(panels, {
        first,
        open: OPEN_NOW,
        failed,
        saves: shown,
        async onStart(chosen, quick) {
          if (!quick) {
            rememberGame(chosen);
            return tell(chosen);
          }
          // A quick start does not replace what the player once chose with care, and tells no story.
          const game = await newWorld(worldSettings(chosen, OPEN_NOW));
          scene.close();
          resolve(game);
        },
      });

    const tell = (chosen: NewGame): void => {
      let game: WorldGame | undefined;
      const story = new Story({
        onBegin(people) {
          newWorld(worldSettings(chosen, OPEN_NOW, people), true).then(
            (made) => {
              game = made;
              scene.reveal(made.map);
              story.lift();
            },
            (error: unknown) => {
              console.error(error);
              scene.forget();
              choose(chosen, true);
            },
          );
        },
        onPlay() {
          if (!game) return;
          const shown = scene.close();
          game.session.send({ type: 'SetSpeed', speed: 1 });
          resolve({ ...game, shown });
        },
      });
      const again = (): void => {
        game?.world.close();
        game = undefined;
        scene.rewind();
        story.again();
      };
      scene.tell(story, showStory(panels, { story, onAgain: again }));
    };
    const begin = (): void => choose(gameFrom(lastGame(), OPEN_NOW, randomWorld()), false);
    if (newestSave(saves.shelf)) showWelcomeBack(panels, { saves: shown, onNew: begin });
    else begin();
  });
}

/** What the three zoom buttons do. */
const LEVEL_ZOOMS = { Strategic: 0.42, Regional: 0.9, Close: 1.8 };

/** Shows a game. `onLoad` gets the one that the player loads instead. Returns what takes it away. */
function start(
  place: HTMLElement,
  panels: HTMLElement,
  game: Game | WorldGame,
  stage: Stage,
  saves: Saves,
  onLoad: (next: WorldGame) => void,
): () => void {
  const { map, session, onMapChange, days } = game;
  const ended = new AbortController();
  const { signal } = ended;
  const { app, atlas } = stage;
  const view = game.shown?.view ?? new MapView(map, atlas, stage.theme, stage.sharpness);
  app.stage.addChild(view.root);

  const camera = new Camera(view.bounds);
  const fit = (): void => camera.resize(app.screen.width, app.screen.height);
  fit();
  const kept = 'kept' in game ? game.kept : undefined;
  const start = viewFrom(kept?.view) ?? ((innerWidth <= 860 && map.phoneStart) || map.start);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const followCalm = (): void => void (camera.smooth = !calm.matches);
  followCalm();
  calm.addEventListener('change', followCalm, { signal });
  const { x, y, zoom } = game.shown?.at ?? start;
  camera.zoomTo(zoom);
  camera.lookAt(x, y);
  if (game.shown) camera.flyTo(start);
  view.showLevel(camera.level);
  camera.onLevelChange((level) => view.showLevel(level));
  app.renderer.on('resize', fit);

  /** The map as it is now. */
  let shown = map;
  let smallMap: SmallMap | undefined;
  const control: MapControl = {
    showOn: (canvas) => void (smallMap = new SmallMap(canvas, shown, atlas, stage.theme)),
    goTo(across, down, dragged) {
      const { x, y } = pointOnSmallMap(map, across, down);
      if (!dragged) return camera.glideTo(x, y);
      camera.stopGlide();
      camera.lookAt(x, y);
    },
    showRegion(id) {
      const { x, y } = centre(idToCell(map.size, id));
      camera.glideTo(x, y + BELOW_CAMP);
    },
    uncover(id, panel) {
      const { x, y } = centre(idToCell(map.size, id));
      camera.uncover(x, y, RADIUS, panel);
    },
    level: () => camera.level,
    setLevel(level) {
      camera.stopZoom();
      camera.zoomBy(LEVEL_ZOOMS[level] / camera.zoom);
    },
    onLevelChange: (listener) => camera.onLevelChange(listener),
  };
  const keeper =
    'world' in game
      ? new GameKeeper({ ...game, ...saves, page: document, frame: window })
      : undefined;
  if (keeper) keeper.view = () => ({ x: camera.x, y: camera.y, zoom: camera.zoom });
  const load: LoadGame = async (from, { evenUnsaved = false } = {}) => {
    const next = await savedWorld(from, saves, keeper);
    try {
      await keeper?.leave();
    } catch (error) {
      if (!evenUnsaved) {
        next.world.close();
        throw new NotSavedFirst(`This game could not be saved first. ${messageOf(error)}`);
      }
    }
    onLoad(next);
  };
  let followMouse: ((seconds: number) => void) | undefined;
  if (!session) showOnlySmallMap(panels, control);
  else {
    const selection = new Selection();
    const saving = keeper && { keeper, shelf: saves.shelf, load };
    showPanels(panels, { session, map: control, selection, saving });
    const showCamp = (): void => {
      const { settlements, guidance } = session.getState();
      view.showHuts(settlements[0]?.huts ?? [0, 0]);
      view.showLife(guidance.wayOfLife);
    };
    session.subscribe(showCamp);
    showCamp();
    const showPicked = (): void => {
      const { picked, pointed } = selection;
      view.showPicked(pickedLand(session.getState().settlements, picked), pointed?.region);
    };
    selection.subscribe(showPicked);
    session.subscribe(showPicked);
    // The sample game has a settlement, but nothing to tell about its land.
    const isThere = (region: number): boolean =>
      session.region(region) !== undefined ||
      pickAt(session.getState().settlements, region).settlement !== undefined;
    followMouse = connectPointing(
      place,
      camera,
      map.size,
      {
        pick: (region) =>
          selection.pick(
            region !== undefined && isThere(region)
              ? pickAt(session.getState().settlements, region)
              : undefined,
          ),
        point: (pointed) =>
          selection.point(pointed && isThere(pointed.region) ? pointed : undefined),
      },
      signal,
    );
  }

  const news = new MapNews((next) => {
    shown = next;
    view.update(next);
    smallMap?.update(next);
  });
  onMapChange?.((next) => news.take(next));

  const stopPainting = stage.onPaint(() => {
    smallMap?.paint(stage.theme);
    view.paint(stage.theme, stage.sharpness);
  });

  const moveCamera = connectCameraInput(place, camera, signal);
  const everyFrame = (ticker: Ticker): void => {
    moveCamera(ticker.elapsedMS / 1000);
    followMouse?.(ticker.elapsedMS / 1000);
    const { speed, decision } = session?.getState() ?? { speed: 1 };
    const pace = decision ? 0 : speed;
    if (!camera.smooth) view.keepUp();
    else if (pace > 0) view.animate(Math.min(0.05, ticker.elapsedMS / 1000) * pace);
    news.catchUp();
    if (days) view.showDay(days());
    view.follow(camera);
    smallMap?.follow(camera, view.busy);
  };
  app.ticker.add(everyFrame);
  describeStats = () => `${camera.level}, zoom ${camera.zoom.toFixed(2)}\n${game.about}`;
  if (game.speed !== undefined) session?.send({ type: 'SetSpeed', speed: game.speed });

  return () => {
    ended.abort();
    keeper?.close();
    if ('world' in game) game.world.close();
    app.ticker.remove(everyFrame);
    app.renderer.off('resize', fit);
    stopPainting();
    clearPanels(panels);
    view.root.destroy({ children: true });
  };
}

/** For the box behind F3, which stays when another game is loaded. */
let describeStats = (): string => '';

/** A place to look at from a save, if it is one. */
function viewFrom(view: View | undefined): View | undefined {
  return view && [view.x, view.y, view.zoom].every(Number.isFinite) ? view : undefined;
}

async function openSaves(): Promise<Saves> {
  const left = new LeftBehind();
  const store = await openSaveStore().catch((error: unknown) => {
    // The game can be played without, and the screen says so.
    console.warn(error);
    return undefined;
  });
  return { left, shelf: await SaveShelf.open(store, left) };
}

async function play(place: HTMLElement, panels: HTMLElement): Promise<void> {
  const noMap = 'The map could not start. ALIVE needs a browser with WebGL 2 turned on.';
  let problem = noMap;
  try {
    const stage = await Stage.open(place);
    problem = 'The world could not be made. Load the page again to try another one.';
    const saves = await openSaves();
    const game = (await askedGame()) ?? (await setUpGame(stage, place, panels, saves));
    problem = noMap;
    const run = (next: Game): void => {
      const stop = start(place, panels, next, stage, saves, (loaded) => {
        stop();
        run(loaded);
      });
    };
    run(game);
    addFrameStats(stage.app, () => describeStats());
  } catch (error) {
    console.error(error);
    place.className = 'problem';
    place.textContent = problem;
  }
}

const place = document.getElementById('game');
const panels = document.getElementById('panels');
if (place && panels) void play(place, panels);
