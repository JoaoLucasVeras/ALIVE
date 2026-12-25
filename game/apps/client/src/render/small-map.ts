import type { Point } from '@alive/hex';
import type { Theme } from '../theme.ts';
import type { Camera } from './camera.ts';
import { regionsAround, regionsToRedraw } from './changes.ts';
import { decorate } from './decoration.ts';
import { corners, HEX_WIDTH, RADIUS } from './map-units.ts';
import { peopleColour } from './peoples.ts';
import { riverLines } from './rivers.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';
import type { Atlas } from './sprites/atlas.ts';
import { SmallSprites } from './sprites/small-sprites.ts';
import { BANDS, groundColour, looksSame } from './terrain.ts';

/** Pixels across: two for each one on the page, as in mockup 0.2. The height follows the world. */
const WIDTH = 480;
/** How strongly a people's colour covers its land, and the fog what nobody sees today. */
const OWNED = 0.75;
const DIMMED = 0.5;

/** The whole world in the corner of the screen, with a frame around the part in view. */
export class SmallMap {
  #canvas: HTMLCanvasElement;
  #map: SampleMap;
  #atlas: Atlas;
  #theme: Theme;
  #sprites: SmallSprites;
  /** The land without people or fog. Slow to draw, so it is kept. */
  #land: HTMLCanvasElement;
  /** The land with owners and fog. Only the frame is drawn over it. */
  #world: HTMLCanvasElement;
  #drawn = '';

  constructor(canvas: HTMLCanvasElement, map: SampleMap, atlas: Atlas, theme: Theme) {
    const { width, height } = mapSize(map);
    this.#canvas = canvas;
    this.#canvas.width = WIDTH;
    this.#canvas.height = Math.round((WIDTH * height) / width);
    this.#map = map;
    this.#atlas = atlas;
    this.#theme = theme;
    this.#land = this.#another();
    this.#world = this.#another();
    this.#sprites = new SmallSprites(atlas, this.#scale.x);
    this.#drawLand();
    this.#drawWorld();
  }

  /** Call it after the atlas has the new theme. */
  paint(theme: Theme): void {
    this.#theme = theme;
    this.#sprites = new SmallSprites(this.#atlas, this.#scale.x);
    this.#drawLand();
    this.#drawWorld();
  }

  /** Shows land that was discovered, or that has another owner. */
  update(map: SampleMap): void {
    const before = this.#map;
    this.#map = map;
    const redraw = regionsToRedraw(before, map, looksSame);
    if (redraw.size > 0) this.#drawLand(redraw);
    const same = map.regions.every((region, id) => {
      const old = before.regions[id];
      return region === old || (region.owner === old?.owner && region.fog === old?.fog);
    });
    if (!same) this.#drawWorld();
  }

  /** Call once a frame. It draws only when the view has moved. */
  follow({ x, y, zoom, width, height }: Camera): void {
    const view = [x, y, zoom, width, height].join();
    const c = this.#canvas.getContext('2d');
    if (view === this.#drawn || !c) return;
    this.#drawn = view;
    c.drawImage(this.#world, 0, 0);
    const { x: across, y: down } = this.#scale;
    c.strokeStyle = this.#theme.label;
    c.lineWidth = 3;
    c.strokeRect(
      (x - width / 2 / zoom + HEX_WIDTH / 2) * across,
      (y - height / 2 / zoom + RADIUS) * down,
      (width / zoom) * across,
      (height / zoom) * down,
    );
  }

  /** Small map pixels for each map unit. */
  get #scale(): Point {
    const { width, height } = mapSize(this.#map);
    return { x: this.#canvas.width / width, y: this.#canvas.height / height };
  }

  #another(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = this.#canvas.width;
    canvas.height = this.#canvas.height;
    return canvas;
  }

  /** A canvas to draw on in map units. */
  #open(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
    const c = canvas.getContext('2d');
    if (!c) throw new Error('This browser cannot draw the small map');
    const { x, y } = this.#scale;
    c.setTransform(x, 0, 0, y, (HEX_WIDTH / 2) * x, RADIUS * y);
    return c;
  }

  /**
   * Ground, coasts, rivers, and the groves and mountains that the large map has from far away.
   * With `only`, just these regions: a whole large world takes a fifth of a second.
   */
  #drawLand(only?: ReadonlySet<SampleRegion>): void {
    const c = this.#open(this.#land);
    c.save();
    if (only) c.clip(shapeOf([...only], GROWN));
    const { water, water2 } = this.#theme;
    const { regions } = this.#map;
    // What stands on the regions around them can reach in.
    const near =
      only && new Set([...only, ...[...only].flatMap((r) => regionsAround(this.#map, r.cell))]);
    const known = (near ? regions.filter((r) => near.has(r)) : regions).filter((r) => r.terrain);
    const dry = known.filter(({ terrain }) => terrain !== 'water');
    // Shows only at the ends of the rows, as every second one begins half a region later.
    c.fillStyle = regions.some(({ fog }) => fog === 'hidden') ? this.#theme.fog2 : water;
    c.fillRect(
      -HEX_WIDTH,
      -RADIUS,
      mapSize(this.#map).width + HEX_WIDTH,
      mapSize(this.#map).height,
    );
    fill(c, known, ({ terrain }) => (terrain === 'water' ? water : undefined), GROWN);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (this.#map.coastlines) {
      const coast = new Path2D();
      for (const { cell } of dry) {
        const ends = corners(cell);
        regionsAround(this.#map, cell).forEach((other, edge) => {
          const [from, to] = [ends[edge], ends[(edge + 1) % 6]];
          if (other?.terrain !== 'water' || !from || !to) return;
          coast.moveTo(from.x, from.y);
          coast.lineTo(to.x, to.y);
        });
      }
      c.strokeStyle = water2;
      for (const { width, light } of BANDS) {
        c.globalAlpha = light;
        c.lineWidth = width;
        c.stroke(coast);
      }
      c.globalAlpha = 1;
    }
    fill(c, dry, ({ cell, terrain }) => terrain && groundColour(cell, terrain, this.#theme));

    c.strokeStyle = water;
    for (const { points, width } of riverLines(this.#map)) {
      c.beginPath();
      for (const { x, y } of points) c.lineTo(x, y);
      c.lineWidth = width;
      c.stroke();
    }
    const { far } = decorate(this.#map);
    for (const placed of known.flatMap(far).sort((a, b) => a.y - b.y))
      this.#sprites.draw(c, placed);
    c.restore();
  }

  #drawWorld(): void {
    const c = this.#open(this.#world);
    const { regions } = this.#map;
    const theme = this.#theme;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.#land, 0, 0);
    c.restore();
    c.globalAlpha = OWNED;
    fill(c, regions, ({ owner }) => {
      if (owner === 'contested') return theme.warn;
      return owner === undefined ? undefined : peopleColour(theme, owner);
    });
    c.globalAlpha = 1;
    fill(c, regions, ({ fog }) => (fog === 'hidden' ? theme.fog2 : undefined), GROWN);
    c.globalAlpha = DIMMED;
    fill(c, regions, ({ fog }) => (fog === 'dimmed' ? theme.fog : undefined), GROWN);
    c.globalAlpha = 1;
    this.#drawn = '';
  }
}

/** Fog is drawn slightly too large, as on the large map, so that no land shows between. */
const GROWN = 0.8;

/** Fills regions with a colour each, all of one colour together, so that no gaps show between. */
function fill(
  c: CanvasRenderingContext2D,
  regions: readonly SampleRegion[],
  colourOf: (region: SampleRegion) => string | undefined,
  grown = 0,
): void {
  const groups = new Map<string, SampleRegion[]>();
  for (const region of regions) {
    const colour = colourOf(region);
    if (!colour) continue;
    const group = groups.get(colour);
    if (group) group.push(region);
    else groups.set(colour, [region]);
  }
  for (const [colour, group] of groups) {
    c.fillStyle = colour;
    c.fill(shapeOf(group, grown));
  }
}

function shapeOf(regions: readonly SampleRegion[], grown: number): Path2D {
  const shape = new Path2D();
  for (const { cell } of regions) {
    corners(cell, RADIUS + grown).forEach(({ x, y }, i) =>
      i ? shape.lineTo(x, y) : shape.moveTo(x, y),
    );
    shape.closePath();
  }
  return shape;
}

/** The map point at a place on the small map, from 0 to 1 across and down. */
export function pointOnSmallMap(map: SampleMap, across: number, down: number): Point {
  const { width, height } = mapSize(map);
  return { x: across * width - HEX_WIDTH / 2, y: down * height - RADIUS };
}

const mapSize = ({ size }: SampleMap): { width: number; height: number } => ({
  width: HEX_WIDTH * (size.cols + 0.5),
  height: 1.5 * RADIUS * (size.rows - 1) + 2 * RADIUS,
});
