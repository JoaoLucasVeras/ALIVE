import type { Theme } from '../theme.ts';
import type { Camera } from './camera.ts';
import { centre, HEX_WIDTH, RADIUS } from './map-units.ts';
import { civColours } from './overlay.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';

/** The whole land in the corner of the screen, with a frame around the part in view. */
export class SmallMap {
  #canvas: HTMLCanvasElement;
  #map: SampleMap;
  #land: HTMLCanvasElement;
  #theme: Theme;
  #drawn = '';

  constructor(canvas: HTMLCanvasElement, map: SampleMap, theme: Theme) {
    this.#canvas = canvas;
    this.#map = map;
    this.#theme = theme;
    this.#land = document.createElement('canvas');
    this.#land.width = canvas.width;
    this.#land.height = canvas.height;
    this.paint(theme);
  }

  /** Small map pixels for each map unit. */
  get #scale(): { x: number; y: number } {
    const { width, height } = mapSize(this.#map);
    return { x: this.#canvas.width / width, y: this.#canvas.height / height };
  }

  paint(theme: Theme): void {
    this.#theme = theme;
    this.#drawn = '';
    const c = this.#land.getContext('2d');
    if (!c) return;
    c.fillStyle = theme.fog;
    c.fillRect(0, 0, this.#land.width, this.#land.height);
    const { x: across, y: down } = this.#scale;
    for (const region of this.#map.regions) {
      const { x, y } = centre(region.cell);
      c.fillStyle = colourOf(region, theme);
      c.beginPath();
      const middle = [(x + HEX_WIDTH / 2) * across, (y + RADIUS) * down] as const;
      c.arc(...middle, RADIUS * across * 0.95, 0, Math.PI * 2);
      c.fill();
    }
  }

  /** Call once a frame. It draws only when the view has moved. */
  follow({ x, y, zoom, width, height }: Camera): void {
    const view = [x, y, zoom, width, height].join();
    const c = this.#canvas.getContext('2d');
    if (view === this.#drawn || !c) return;
    this.#drawn = view;
    c.drawImage(this.#land, 0, 0);
    const { x: across, y: down } = this.#scale;
    c.strokeStyle = this.#theme.label;
    c.lineWidth = 2;
    c.strokeRect(
      (x - width / 2 / zoom + HEX_WIDTH / 2) * across,
      (y - height / 2 / zoom + RADIUS) * down,
      (width / zoom) * across,
      (height / zoom) * down,
    );
  }
}

/** The map point at a place on the small map, from 0 to 1 across and down. */
export function pointOnSmallMap(
  map: SampleMap,
  across: number,
  down: number,
): { x: number; y: number } {
  const { width, height } = mapSize(map);
  return { x: across * width - HEX_WIDTH / 2, y: down * height - RADIUS };
}

const mapSize = ({ size }: SampleMap): { width: number; height: number } => ({
  width: HEX_WIDTH * (size.cols + 0.5),
  height: 1.5 * RADIUS * (size.rows - 1) + 2 * RADIUS,
});

function colourOf({ owner, terrain, fog }: SampleRegion, theme: Theme): string {
  if (fog === 'hidden') return theme.fog2;
  if (owner === 'contested') return theme.warn;
  if (owner !== undefined) return civColours(theme)[owner] ?? theme.accent;
  if (terrain === 'water') return theme.water;
  if (terrain === 'desert' || terrain === 'tundra') return theme[terrain];
  return terrain === 'forest' ? theme.forest : theme.plains;
}
