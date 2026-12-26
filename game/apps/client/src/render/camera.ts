export const MIN_ZOOM = 0.3;
export const MAX_ZOOM = 2.6;
const ZOOM_SECONDS = 0.15;
const GLIDE_SECONDS = 0.7;
const FLY_SECONDS = 1.6;
/** Pixels to keep free beside a panel. */
const BESIDE = 8;

export type ZoomLevel = 'Strategic' | 'Regional' | 'Close';

export function zoomLevel(zoom: number): ZoomLevel {
  if (zoom < 0.6) return 'Strategic';
  return zoom > 1.35 ? 'Close' : 'Regional';
}

export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A part of the screen, in pixels. */
export type Box = Bounds;

interface ZoomMove {
  from: number;
  to: number;
  seconds: number;
  screenX: number;
  screenY: number;
}

interface View {
  x: number;
  y: number;
  zoom: number;
}

interface Glide {
  from: View;
  to: View;
  seconds: number;
  /** How long it takes, in seconds. */
  lasts: number;
}

/** What part of the map is on screen. `x` and `y` are the map point in the middle of the screen. */
export class Camera {
  x = 0;
  y = 0;
  zoom = 0.9;
  width = 1;
  height = 1;
  /** With reduced motion, zooming happens at once. */
  smooth = true;

  #bounds: Bounds;
  #zoomMove: ZoomMove | undefined;
  #glide: Glide | undefined;
  #levelListeners: ((level: ZoomLevel) => void)[] = [];

  constructor(bounds: Bounds) {
    this.#bounds = bounds;
  }

  get level(): ZoomLevel {
    return zoomLevel(this.zoom);
  }

  onLevelChange(listener: (level: ZoomLevel) => void): void {
    this.#levelListeners.push(listener);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  /** Moves the map by a distance on the screen, as a finger would drag it. */
  dragBy(screenX: number, screenY: number): void {
    this.#glide = undefined;
    this.lookAt(this.x - screenX / this.zoom, this.y - screenY / this.zoom);
  }

  /** Puts a map point in the middle. The middle always stays on the map. */
  lookAt(x: number, y: number): void {
    const { left, top, right, bottom } = this.#bounds;
    this.x = Math.min(right, Math.max(left, x));
    this.y = Math.min(bottom, Math.max(top, y));
  }

  /** Glides to a map point, as in mockup 0.2. Any other move ends it. */
  glideTo(x: number, y: number): void {
    this.stopZoom();
    if (!this.smooth) return this.lookAt(x, y);
    this.#glideTo({ x, y, zoom: this.zoom }, GLIDE_SECONDS);
  }

  /** Glides and zooms at once, slowly, as from the opening into the game. */
  flyTo(to: Readonly<View>): void {
    this.stopZoom();
    if (this.smooth) return this.#glideTo(to, FLY_SECONDS);
    this.zoomTo(to.zoom);
    this.lookAt(to.x, to.y);
  }

  #glideTo(to: View, lasts: number): void {
    this.#glide = { from: { x: this.x, y: this.y, zoom: this.zoom }, to, seconds: 0, lasts };
  }

  /**
   * Glides so that a circle on the map is not behind a box on the screen: to the left of it where
   * there is room, and else below it. Stays where it is when it is clear already, or on its way.
   */
  uncover(x: number, y: number, radius: number, box: Box): void {
    if (this.#glide) return;
    const at = this.toScreen(x, y);
    const wide = radius * this.zoom + BESIDE;
    const isClear =
      at.x + wide <= box.left ||
      at.x - wide >= box.right ||
      at.y + wide <= box.top ||
      at.y - wide >= box.bottom;
    if (isClear) return;
    const left = box.left - wide;
    const [toLeft, down] = left >= wide ? [at.x - left, 0] : [0, box.bottom + wide - at.y];
    this.glideTo(this.x + toLeft / this.zoom, this.y - down / this.zoom);
  }

  stopGlide(): void {
    this.#glide = undefined;
  }

  /** Zooms at once, keeping the map point under this screen point where it is. */
  zoomTo(zoom: number, screenX = this.width / 2, screenY = this.height / 2): void {
    const before = this.level;
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
    const point = this.toMap(screenX, screenY);
    this.zoom = next;
    this.lookAt(
      point.x - (screenX - this.width / 2) / next,
      point.y - (screenY - this.height / 2) / next,
    );
    if (this.level !== before) for (const tell of this.#levelListeners) tell(this.level);
  }

  /** Zooms smoothly. Several quick steps add up. */
  zoomBy(factor: number, screenX = this.width / 2, screenY = this.height / 2): void {
    this.#glide = undefined;
    const goal = (this.#zoomMove?.to ?? this.zoom) * factor;
    const to = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, goal));
    if (!this.smooth) return this.zoomTo(to, screenX, screenY);
    this.#zoomMove = { from: this.zoom, to, seconds: 0, screenX, screenY };
  }

  stopZoom(): void {
    this.#zoomMove = undefined;
  }

  /** Call once a frame. */
  update(seconds: number): void {
    this.#glideOn(seconds);
    const move = this.#zoomMove;
    if (!move) return;
    move.seconds += seconds;
    const done = Math.min(1, move.seconds / ZOOM_SECONDS);
    const eased = 1 - (1 - done) ** 3;
    // Multiplying, rather than adding, makes zooming feel even at every size.
    this.zoomTo(move.from * (move.to / move.from) ** eased, move.screenX, move.screenY);
    if (done === 1) this.#zoomMove = undefined;
  }

  #glideOn(seconds: number): void {
    const glide = this.#glide;
    if (!glide) return;
    glide.seconds += seconds;
    const done = Math.min(1, glide.seconds / glide.lasts);
    const eased = done < 0.5 ? 4 * done ** 3 : 1 - (2 - 2 * done) ** 3 / 2;
    const { from, to } = glide;
    if (from.zoom !== to.zoom) this.zoomTo(from.zoom * (to.zoom / from.zoom) ** eased);
    this.lookAt(from.x + (to.x - from.x) * eased, from.y + (to.y - from.y) * eased);
    if (done === 1) this.#glide = undefined;
  }

  toMap(screenX: number, screenY: number): { x: number; y: number } {
    return {
      x: (screenX - this.width / 2) / this.zoom + this.x,
      y: (screenY - this.height / 2) / this.zoom + this.y,
    };
  }

  toScreen(x: number, y: number): { x: number; y: number } {
    return {
      x: (x - this.x) * this.zoom + this.width / 2,
      y: (y - this.y) * this.zoom + this.height / 2,
    };
  }
}
