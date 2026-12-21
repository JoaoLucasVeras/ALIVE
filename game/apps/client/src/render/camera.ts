export const MIN_ZOOM = 0.3;
export const MAX_ZOOM = 2.6;
const ZOOM_SECONDS = 0.15;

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

interface ZoomMove {
  from: number;
  to: number;
  seconds: number;
  screenX: number;
  screenY: number;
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
    this.lookAt(this.x - screenX / this.zoom, this.y - screenY / this.zoom);
  }

  /** Puts a map point in the middle. The middle always stays on the map. */
  lookAt(x: number, y: number): void {
    const { left, top, right, bottom } = this.#bounds;
    this.x = Math.min(right, Math.max(left, x));
    this.y = Math.min(bottom, Math.max(top, y));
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
    const move = this.#zoomMove;
    if (!move) return;
    move.seconds += seconds;
    const done = Math.min(1, move.seconds / ZOOM_SECONDS);
    const eased = 1 - (1 - done) ** 3;
    // Multiplying, rather than adding, makes zooming feel even at every size.
    this.zoomTo(move.from * (move.to / move.from) ** eased, move.screenX, move.screenY);
    if (done === 1) this.#zoomMove = undefined;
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
