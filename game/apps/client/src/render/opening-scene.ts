import type { Point } from '@alive/hex';
import { Container, Graphics } from 'pixi.js';
import type { Story } from '../session/story.ts';
import { WALKED_BEFORE } from '../session/story.ts';
import type { Theme } from '../theme.ts';
import { THEMES } from '../theme.ts';
import type { ZoomLevel } from './camera.ts';
import { Camera } from './camera.ts';
import type { Spot } from './camp-life.ts';
import { seatOf } from './camp-life.ts';
import { CampView } from './camp-view.ts';
import { centre } from './map-units.ts';
import { MapView } from './map-view.ts';
import type { SampleMap } from './sample-map.ts';
import { cosmeticRandom, openingMap } from './sample-map.ts';
import { ALWAYS_SUMMER, onTheWay, SPRING, SUMMER } from './season.ts';
import type { Stage } from './stage.ts';

/** The way the ten people take out of the winter, from the mountains to the valley. */
const TRAIL: readonly Point[] = (
  [
    [10, 0],
    [9, 1],
    [8, 2],
    [7, 3],
    [6, 4],
    [5, 5],
    [5, 6],
  ] as const
).map(([col, row]) => centre({ col, row }));
/** Where they make their camp: the end of the way. */
const HOME = TRAIL.at(-1) ?? { x: 0, y: 0 };
/** Below this width the screens lie under the scene instead of beside it, as in new-game.css. */
const NARROW = 860;
/** The mist is soft, so half of its pixels are enough. */
const MIST_SCALE = 0.5;
/** How far the view moves to show the smoke in the east, in map units. */
const LOOK_EAST = 62;
/** The part of the lifting in which the real land takes the place of the valley, under the mist. */
const CHANGE_LAND = 0.2;
const PUFFS = 16;
/** How long drawing the spring may take in one picture. */
const SPRING_MS = 1;
const ANYWHERE = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };

interface Flake extends Point {
  radius: number;
  speed: number;
  phase: number;
}

/** The real land, once the world is made. */
interface RealLand {
  view: MapView;
  camera: Camera;
  /** Where its camp is, seen from the camp of the valley. */
  away: Point;
}

/** What the opening leaves for the game: its map, and where the view was. */
export interface RevealedMap {
  view: MapView;
  at: { x: number; y: number; zoom: number };
}

/**
 * What lies behind the screens before a game, as in mockups 0.1 and 0.5. Ten people wait in the snowy
 * mountains, walk to a valley and make their camp, which shows the way of life the player picks. Then
 * the mist lifts from the real land. Mist, snow and smoke are a canvas of their own over the map.
 */
export class OpeningScene {
  readonly #stage: Stage;
  readonly #place: HTMLElement;
  readonly #root = new Container();
  /** The valley with the people. It goes when the real land is there. */
  readonly #valley = new Container();
  readonly #land: MapView;
  readonly #camera = new Camera(ANYWHERE);
  readonly #snowOnLand = new Graphics();
  readonly #ground = new Container();
  readonly #camp: CampView;
  #real: RealLand | undefined;
  #story: Story | undefined;
  /** Writes the story's words as they are now, and gives how far down they begin, in pixels. */
  #followWords: () => number = () => 0;
  /** How far down the camp is on the screen, how far left of the middle, and how far to the east we look. */
  #aim: { down: number; aside: number; east: number } | undefined;
  #level: ZoomLevel | undefined;
  readonly #sky = document.createElement('canvas');
  readonly #mist = document.createElement('canvas');
  readonly #flakes: Flake[];
  readonly #clouds: { start: number; speed: number; down: number; radius: number }[];
  readonly #calm = matchMedia('(prefers-reduced-motion: reduce)');
  readonly #stopPainting: () => void;
  /** Seconds that things have moved. It stands still while the story is paused. */
  #seconds = 0;

  readonly #animate = (): void => {
    const seconds = Math.min(0.05, this.#stage.app.ticker.elapsedMS / 1000);
    const calm = this.#calm.matches;
    if (this.#story?.paused || (calm && !this.#story)) return;
    this.#story?.step(seconds, calm);
    // The last step may have begun the game, which takes this scene away.
    if (this.#root.destroyed) return;
    if (!calm) this.#seconds += seconds;
    if (this.#story) this.#prepareSpring();
    this.#movePeople(seconds);
    this.#draw(calm ? 1 : seconds);
  };
  readonly #redraw = (): void => this.#draw(1);

  constructor(stage: Stage, place: HTMLElement) {
    this.#stage = stage;
    this.#place = place;
    const { app, atlas, theme, sharpness } = stage;
    const map = openingMap();
    this.#land = new MapView(map, atlas, theme, sharpness);
    this.#camp = new CampView(map.campToCome ?? { col: 0, row: 0 }, atlas);
    this.#camp.showHuts([0, 0]);
    this.#ground.addChild(this.#camp.root);
    this.#valley.addChild(this.#land.root, this.#snowOnLand, this.#ground);
    this.#root.addChild(this.#valley);
    app.stage.addChild(this.#root);

    const random = cosmeticRandom(90211);
    this.#flakes = Array.from({ length: 150 }, () => ({
      x: random(),
      y: random(),
      radius: 1 + random() * 2,
      speed: 0.05 + random() * 0.07,
      phase: random() * 6.28,
    }));
    this.#clouds = Array.from({ length: 26 }, () => ({
      start: random(),
      speed: 5 + random() * 8,
      down: random(),
      radius: 24 + random() * 26,
    }));
    this.#sky.className = 'sky';
    place.classList.add('opening');
    place.append(this.#sky);

    this.#stopPainting = stage.onPaint(() => {
      this.#land.paint(stage.theme, stage.sharpness);
      this.#real?.view.paint(stage.theme, stage.sharpness);
      this.#redraw();
    });
    app.renderer.on('resize', this.#redraw);
    this.#calm.addEventListener('change', this.#redraw);
    app.ticker.add(this.#animate);
    this.#movePeople(0);
    this.#redraw();
  }

  /** Lets the people walk and settle as the story goes on. */
  tell(story: Story, followWords: () => number): void {
    this.#story = story;
    this.#followWords = followWords;
  }

  /** Back to the snow and the waiting people, for another start. */
  rewind(): void {
    this.#real?.view.root.destroy({ children: true });
    this.#real = undefined;
    this.#land.showSeason(ALWAYS_SUMMER);
    this.#valley.visible = true;
    this.#aim = undefined;
  }

  /** The people waiting behind the setup screens again. */
  forget(): void {
    this.rewind();
    this.#story = undefined;
    this.#movePeople(0);
    this.#redraw();
  }

  /** Puts the real land under the mist, with its camp where the valley's was. */
  reveal(map: SampleMap): void {
    const { atlas, theme, sharpness } = this.#stage;
    const view = new MapView(map, atlas, theme, sharpness);
    const home = map.homes[0] ? centre(map.homes[0].cell) : HOME;
    view.showHuts([0, 0]);
    view.showNames(0);
    view.startAt(this.#seconds);
    view.continueFrom(this.#camp);
    view.root.alpha = 0;
    const away = { x: home.x - HOME.x, y: home.y - HOME.y };
    this.#real = { view, camera: new Camera(ANYWHERE), away };
    this.#level = undefined;
    this.#root.addChild(view.root);
  }

  /** Takes the scene away, to make room for the map. Hands over the real land if it was shown. */
  close(): RevealedMap | undefined {
    this.#stage.app.ticker.remove(this.#animate);
    this.#stage.app.renderer.off('resize', this.#redraw);
    this.#calm.removeEventListener('change', this.#redraw);
    this.#stopPainting();
    const real = this.#real;
    if (real) this.#root.removeChild(real.view.root);
    this.#root.destroy({ children: true });
    this.#sky.remove();
    this.#place.classList.remove('opening');
    if (!real) return undefined;
    const { view, camera } = real;
    view.root.alpha = 1;
    view.showNames(1);
    return { view, at: { x: camera.x, y: camera.y, zoom: camera.zoom } };
  }

  get #walked(): number {
    return this.#story?.walked ?? WALKED_BEFORE;
  }
  get #lifted(): number {
    return this.#story?.lifted ?? 0;
  }
  get #dark(): boolean {
    return this.#stage.theme === THEMES.dark;
  }

  /** People walk one behind the other, then sit down around the fire, then go about their day. */
  #movePeople(seconds: number): void {
    const story = this.#story;
    const walked = this.#walked;
    const camp = story?.camp ?? 0;
    const calm = this.#calm.matches;
    this.#camp.settle(camp, story?.living ?? false);
    if (story) this.#camp.showLife(story.wayOfLife);
    this.#camp.animate(this.#seconds, calm ? 0 : seconds);
    if (!calm) this.#real?.view.animate(seconds);
    if (camp === 1) return;
    const settled = camp * camp * (3 - 2 * camp);
    const walking = story !== undefined && !calm && (walked < 1 || camp > 0);
    WALKERS.forEach(({ side, behind }, person) => {
      const { x, y } = pointOnTrail(walked - behind);
      const [fromX, fromY] = [x + side - HOME.x, y + side * 0.5 - HOME.y];
      const [toX, toY] = seatOf(person);
      const at: Spot = [fromX + (toX - fromX) * settled, fromY + (toY - fromY) * settled];
      this.#camp.putPerson(person, at, walking, this.#seconds);
    });
  }

  /** `seconds` since the last picture say how far the view glides. 1 is enough to be there at once. */
  #draw(seconds: number): void {
    const { width, height } = this.#stage.app.screen;
    this.#aimCamera(width, height, seconds);
    const camera = this.#camera;
    if (camera.level !== this.#level) {
      this.#level = camera.level;
      this.#land.showLevel(camera.level);
      this.#real?.view.showLevel(camera.level);
    }
    this.#land.follow(camera);
    const corner = camera.toScreen(0, 0);
    this.#ground.position.set(corner.x, corner.y);
    this.#ground.scale.set(camera.zoom);
    this.#snowOnLand
      .clear()
      .rect(0, 0, width, height)
      .fill({ color: '#f4f7fa', alpha: (this.#dark ? 0.32 : 0.62) * winterAt(this.#walked) });
    if (this.#real) this.#showReal(this.#real);
    this.#drawSky(width, height);
  }

  /** Draws the spring a little in each picture, so that it is there when the mist lifts. */
  #prepareSpring(): void {
    const until = performance.now() + SPRING_MS;
    this.#stage.atlas.prepareSeason(SPRING, () => performance.now() < until);
  }

  #showReal({ view, camera, away }: RealLand): void {
    const lifted = this.#lifted;
    const { x, y, zoom, width, height } = this.#camera;
    // The valley is in summer, as in the mockup, and the game begins in spring.
    const season = onTheWay(SUMMER, SPRING, lifted);
    this.#land.showSeason(season);
    view.showSeason(season);
    camera.resize(width, height);
    camera.zoomTo(zoom);
    camera.lookAt(x + away.x, y + away.y);
    view.follow(camera);
    view.root.alpha = Math.min(1, lifted / CHANGE_LAND);
    this.#valley.visible = lifted < CHANGE_LAND;
    view.showNames(Math.min(1, Math.max(0, (lifted - 0.25) * 5)));
  }

  /** Puts the people in the middle of what the words or screens leave free. */
  #aimCamera(width: number, height: number, seconds: number): void {
    const moment = this.#story?.moment;
    const atSide = !moment || moment === 'life' || moment === 'goals';
    const narrow = width <= NARROW;
    const words = this.#followWords();
    // The width of the card and the edge beside it, as in new-game.css.
    const covered = atSide && !narrow ? Math.min(540, width * 0.46) + 24 : 0;
    const down = atSide ? height * (narrow ? 0.2 : 0.5) : Math.min(height * 0.37, words * 0.54);
    const want = { down, aside: covered / 2, east: moment === 'smoke' ? LOOK_EAST : 0 };
    const now = (this.#aim ??= { ...want });
    // The mockup goes this part of the way 60 times a second.
    const glide = (part: number): number => (seconds >= 1 ? 1 : 1 - (1 - part) ** (seconds * 60));
    now.down += (want.down - now.down) * glide(0.07);
    now.aside += (want.aside - now.aside) * glide(0.07);
    now.east += (want.east - now.east) * glide(0.04);

    const near = narrow ? 1.45 : 1.9;
    const far = narrow ? 0.72 : Math.max(0.6, Math.min(1.1, height / 900));
    const lifted = this.#lifted;
    const camera = this.#camera;
    camera.resize(width, height);
    camera.zoomTo(near + (far - near) * lifted * lifted * (3 - 2 * lifted));
    const { x, y } = pointOnTrail(this.#walked - 0.04);
    camera.lookAt(
      x + now.east + now.aside / camera.zoom,
      y + (height / 2 - now.down) / camera.zoom,
    );
  }

  #drawSky(width: number, height: number): void {
    const sharp = this.#stage.sharpness;
    const lifted = this.#lifted;
    const sky = sized(this.#sky, width * sharp, height * sharp);
    sky.setTransform(sharp, 0, 0, sharp, 0, 0);
    sky.clearRect(0, 0, width, height);
    if (lifted < 1) {
      this.#drawMist(this.#stage.theme, width, height);
      sky.globalAlpha = Math.min(1, (1 - lifted) * 4);
      sky.drawImage(this.#mist, 0, 0, width, height);
      sky.globalAlpha = 1;
    }
    this.#drawSmoke(sky, width);
    const winter = winterAt(this.#walked);
    if (this.#calm.matches || winter === 0) return;
    sky.fillStyle = this.#dark ? '#fff' : '#9fb3c4';
    sky.globalAlpha = Math.min(1, winter * 1.6) * 0.8;
    for (const { x, y, radius, speed, phase } of this.#flakes) {
      const down = (y + this.#seconds * speed) % 1;
      const swing = Math.sin(this.#seconds + phase) * 0.006;
      const across = (x + this.#seconds * 0.02 + swing) % 1;
      sky.beginPath();
      sky.arc(across * width, down * height, radius, 0, 6.283);
      sky.fill();
    }
    sky.globalAlpha = 1;
  }

  /** The smoke of other people, rising out of the mist in the east. */
  #drawSmoke(sky: CanvasRenderingContext2D, width: number): void {
    const seen = Math.min(1, (this.#aim?.east ?? 0) / 45);
    if (seen <= 0.02) return;
    const from = this.#camera.toScreen(HOME.x + (width <= NARROW ? 112 : 262), HOME.y - 34);
    const time = this.#seconds;
    for (let i = 0; i < PUFFS; i++) {
      const age = (i / PUFFS + (this.#calm.matches ? 0 : time * 0.05)) % 1;
      const x = from.x + Math.sin(age * 6 + time * 0.4) * 12 * age + age * 34;
      const y = from.y - age * 130;
      const radius = 9 + age * 30;
      const puff = sky.createRadialGradient(x, y, 0, x, y, radius);
      const strength = 0.55 * seen * Math.min(1, age * 8) * (1 - age);
      puff.addColorStop(0, `rgba(112,120,117,${strength})`);
      puff.addColorStop(1, 'rgba(112,120,117,0)');
      sky.fillStyle = puff;
      sky.beginPath();
      sky.arc(x, y, radius, 0, 6.283);
      sky.fill();
    }
  }

  /** Mist everywhere except around the people and, faintly, along the way they came. */
  #drawMist(theme: Theme, width: number, height: number): void {
    const camera = this.#camera;
    const { zoom } = camera;
    const mist = sized(this.#mist, width * MIST_SCALE, height * MIST_SCALE);
    mist.setTransform(MIST_SCALE, 0, 0, MIST_SCALE, 0, 0);
    mist.globalCompositeOperation = 'source-over';
    mist.fillStyle = theme.fog;
    mist.fillRect(0, 0, width, height);
    mist.strokeStyle = theme.fog2;
    mist.lineWidth = 5;
    const span = width + 260;
    for (const { start, speed, down, radius } of this.#clouds) {
      const along = start * span + this.#seconds * speed - camera.x * zoom * 0.25;
      const x = (((along % span) + span) % span) - 130;
      const y = down * height;
      mist.beginPath();
      mist.arc(x, y, radius, 3.4, 5.6);
      mist.arc(x + radius * 1.5, y - radius * 0.3, radius * 1.1, 3.6, 6);
      mist.stroke();
    }
    mist.globalCompositeOperation = 'destination-out';
    const clear = (at: Point, radius: number, strength: number): void => {
      const { x, y } = camera.toScreen(at.x, at.y);
      const hole = mist.createRadialGradient(x, y, radius * 0.35, x, y, radius);
      hole.addColorStop(0, `rgba(0,0,0,${strength})`);
      hole.addColorStop(1, 'rgba(0,0,0,0)');
      mist.fillStyle = hole;
      mist.beginPath();
      mist.arc(x, y, radius, 0, 6.283);
      mist.fill();
    };
    const walked = this.#walked;
    for (let at = walked; at > Math.max(0, walked - 0.5); at -= 0.06) {
      clear(pointOnTrail(at), 95 * zoom, 0.16);
    }
    const lifted = this.#lifted;
    const camp = (this.#story?.camp ?? 0) * (this.#story?.living ? 92 : 40);
    clear(pointOnTrail(walked - 0.04), (112 + camp + lifted * lifted * 1500) * zoom, 1);
  }
}

/** How much snow lies there, from 1 to 0. It is gone after three quarters of the way. */
const winterAt = (walked: number): number => Math.max(0, 1 - walked / 0.75);

/** The ten people: how far each one walks beside the way, and behind the first. */
const WALKERS = Array.from({ length: 10 }, (_, person) => ({
  side: (person % 2 ? 1 : -1) * (3 + cosmeticRandom(person * 77 + 5)() * 5),
  behind: person * 0.011,
}));

function pointOnTrail(along: number): Point {
  const place = Math.max(0, along) * (TRAIL.length - 1);
  const i = Math.floor(place);
  const from = TRAIL[i] ?? { x: 0, y: 0 };
  const to = TRAIL[i + 1] ?? from;
  return { x: from.x + (to.x - from.x) * (place - i), y: from.y + (to.y - from.y) * (place - i) };
}

/** The canvas's pen, after giving it this many pixels. */
function sized(canvas: HTMLCanvasElement, width: number, height: number): CanvasRenderingContext2D {
  const [across, down] = [Math.ceil(width), Math.ceil(height)];
  if (canvas.width !== across) canvas.width = across;
  if (canvas.height !== down) canvas.height = down;
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('This browser cannot draw on a canvas.');
  return pen;
}
