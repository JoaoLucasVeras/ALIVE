import type { Point } from '@alive/hex';
import { Container, Graphics, Sprite } from 'pixi.js';
import type { Theme } from '../theme.ts';
import { THEMES } from '../theme.ts';
import { Camera } from './camera.ts';
import { centre } from './map-units.ts';
import { MapView } from './map-view.ts';
import { cosmeticRandom, openingMap } from './sample-map.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';
import { personAt } from './sprites/people.ts';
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
/** How far they have come while the player sets up the game. The whole way is 1. */
const WALKED = 0.1;
/** Below this width the screens lie under the scene instead of beside it, as in new-game.css. */
const NARROW = 860;
/** The mist is soft, so half of its pixels are enough. */
const MIST_SCALE = 0.5;

interface Flake extends Point {
  radius: number;
  speed: number;
  phase: number;
}

/**
 * What lies behind the screens before a game, as in mockups 0.1 and 0.5: ten people in the snowy
 * mountains, with mist around them. The snow and the mist are a canvas of their own over the map.
 */
export class OpeningScene {
  readonly #stage: Stage;
  readonly #place: HTMLElement;
  readonly #root = new Container();
  readonly #view: MapView;
  readonly #camera: Camera;
  readonly #snowOnLand = new Graphics();
  readonly #people = new Container();
  readonly #sky = document.createElement('canvas');
  readonly #mist = document.createElement('canvas');
  readonly #flakes: Flake[];
  readonly #clouds: { start: number; speed: number; down: number; radius: number }[];
  readonly #calm = matchMedia('(prefers-reduced-motion: reduce)');
  readonly #stopPainting: () => void;
  readonly #animate = (): void => {
    if (this.#calm.matches) return;
    this.#seconds += Math.min(0.05, this.#stage.app.ticker.elapsedMS / 1000);
    this.#drawSky();
  };
  readonly #fit = (): void => {
    this.#aim();
    this.#drawSky();
  };
  #seconds = 0;

  constructor(stage: Stage, place: HTMLElement) {
    this.#stage = stage;
    this.#place = place;
    const { app, atlas, theme, sharpness } = stage;
    this.#view = new MapView(openingMap(), atlas, theme, sharpness);
    this.#camera = new Camera(this.#view.bounds);
    this.#root.addChild(this.#view.root, this.#snowOnLand, this.#people);
    app.stage.addChild(this.#root);
    for (const { look, x, y } of walkers()) {
      const sprite = new Sprite({ texture: atlas.textures[personAt(look, undefined)], x, y });
      sprite.scale.set(1 / ATLAS_SCALE);
      this.#people.addChild(sprite);
    }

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
      this.#view.paint(stage.theme, stage.sharpness);
      this.#fit();
    });
    app.renderer.on('resize', this.#fit);
    this.#calm.addEventListener('change', this.#fit);
    app.ticker.add(this.#animate);
    this.#fit();
  }

  /** Takes the scene away, to make room for the map. */
  close(): void {
    this.#stage.app.ticker.remove(this.#animate);
    this.#stage.app.renderer.off('resize', this.#fit);
    this.#calm.removeEventListener('change', this.#fit);
    this.#stopPainting();
    this.#root.destroy({ children: true });
    this.#sky.remove();
    this.#place.classList.remove('opening');
  }

  /** Puts the people in the middle of what the screens leave free. */
  #aim(): void {
    const { width, height } = this.#stage.app.screen;
    const narrow = width <= NARROW;
    const camera = this.#camera;
    camera.resize(width, height);
    camera.zoomTo(narrow ? 1.45 : 1.9);
    const { zoom } = camera;
    // The width of the card and the edge beside it, as in new-game.css.
    const covered = narrow ? 0 : Math.min(540, width * 0.46) + 24;
    const down = height * (narrow ? 0.2 : 0.5);
    const { x, y } = pointOnTrail(WALKED - 0.04);
    camera.lookAt(x + covered / 2 / zoom, y + (height / 2 - down) / zoom);
    this.#view.showLevel(camera.level);
    this.#view.follow(camera);
    const corner = camera.toScreen(0, 0);
    this.#people.position.set(corner.x, corner.y);
    this.#people.scale.set(zoom);
    this.#snowOnLand
      .clear()
      .rect(0, 0, width, height)
      .fill({ color: '#f4f7fa', alpha: (this.#dark ? 0.32 : 0.62) * WINTER });
  }

  get #dark(): boolean {
    return this.#stage.theme === THEMES.dark;
  }

  #drawSky(): void {
    const { screen } = this.#stage.app;
    const { width, height } = screen;
    const sharp = this.#stage.sharpness;
    this.#drawMist(this.#stage.theme, width, height);
    const sky = sized(this.#sky, width * sharp, height * sharp);
    sky.setTransform(sharp, 0, 0, sharp, 0, 0);
    sky.clearRect(0, 0, width, height);
    sky.drawImage(this.#mist, 0, 0, width, height);
    if (this.#calm.matches) return;
    sky.fillStyle = this.#dark ? '#fff' : '#9fb3c4';
    sky.globalAlpha = 0.8;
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
    for (let at = WALKED; at > 0; at -= 0.06) clear(pointOnTrail(at), 95 * zoom, 0.16);
    clear(pointOnTrail(WALKED - 0.04), 112 * zoom, 1);
  }
}

/** How much snow lies here. It is gone after three quarters of the way. */
const WINTER = 1 - WALKED / 0.75;

/** The ten people one behind the other, those at the back first. */
function walkers(): (Point & { look: number })[] {
  return Array.from({ length: 10 }, (_, look) => {
    const side = (look % 2 ? 1 : -1) * (3 + cosmeticRandom(look * 77 + 5)() * 5);
    const { x, y } = pointOnTrail(WALKED - look * 0.011);
    return { look, x: x + side, y: y + side * 0.5 };
  }).sort((a, b) => a.y - b.y);
}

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
