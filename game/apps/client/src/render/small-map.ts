import type { Point } from '@alive/hex';
import type { Theme } from '../theme.ts';
import type { Camera } from './camera.ts';
import {
  looksSame,
  regionsAround,
  regionsToRedraw,
  regionsWithOtherHomes,
  regionsWithOtherRoads,
} from './changes.ts';
import { decorate } from './decoration.ts';
import { centre, corners, HEX_WIDTH, RADIUS } from './map-units.ts';
import { peopleColour } from './peoples.ts';
import { riverLines } from './rivers.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';
import type { Atlas } from './sprites/atlas.ts';
import { SmallSprites } from './sprites/small-sprites.ts';
import { shadeOf } from './ground-palette.ts';
import { BANDS } from './terrain.ts';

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
  /** The parts that changed since they were drawn. */
  #stale: { land: Box[]; world: Box[] } = { land: [], world: [] };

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
    this.#stale = { land: [], world: [] };
    this.#drawLand();
    this.#drawWorld();
  }

  /** Takes a map with land that was discovered, or that has another owner. `follow` draws it. */
  update(map: SampleMap): void {
    const before = this.#map;
    this.#map = map;
    const { regions, homes, roadLinks } = before;
    if (map.regions === regions && map.homes === homes && map.roadLinks === roadLinks) return;
    // Trees make room for what is built, on this map too.
    const land = [
      ...new Set([
        ...regionsToRedraw(before, map, looksSame),
        ...regionsWithOtherHomes(before, map),
        ...regionsWithOtherRoads(before, map),
      ]),
    ];
    const held = map.regions.filter((region, id) => {
      const old = before.regions[id];
      return region !== old && (region.owner !== old?.owner || region.fog !== old?.fog);
    });
    this.#stale = {
      land: join(this.#stale.land, this.#partsAround(land)),
      world: join(this.#stale.world, this.#partsAround([...land, ...held])),
    };
  }

  /**
   * Call once a frame. It draws only when the view has moved or something changed. While the large
   * map is `busy` with what changed, this one waits, so that no picture takes long.
   */
  follow({ x, y, zoom, width, height }: Camera, busy = false): void {
    if (!busy) this.#catchUp();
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

  #catchUp(): void {
    const { land, world } = this.#stale;
    // One part for each picture on the screen.
    const next = land.pop();
    if (next) return this.#drawLand(next);
    const last = world.pop();
    if (last) this.#drawWorld(last);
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

  /** Boxes of whole pixels around these regions with all that stands on them, one where they touch. */
  #partsAround(regions: readonly SampleRegion[]): Box[] {
    return join(
      regions.map((region) => {
        const { left, top, right, bottom } = this.#boxOf(region);
        return {
          left: Math.floor(left),
          top: Math.floor(top),
          right: Math.ceil(right),
          bottom: Math.ceil(bottom),
        };
      }),
    );
  }

  /** Where a region and all that stands on it are, in pixels. */
  #boxOf({ cell }: SampleRegion): Box {
    const { x, y } = centre(cell);
    const { x: across, y: down } = this.#scale;
    return {
      left: (x - REACHES) * across,
      top: (y - REACHES) * down,
      right: (x + HEX_WIDTH + REACHES) * across,
      bottom: (y + 2 * RADIUS + REACHES) * down,
    };
  }

  /** The regions whose drawing can reach into a part of the picture, in the order of the map. */
  #regionsIn(part: Box | undefined): readonly SampleRegion[] {
    const { regions } = this.#map;
    return part ? regions.filter((region) => touch(part, this.#boxOf(region))) : regions;
  }

  /** From here on only this part of the picture is drawn. Until the next `restore`. */
  #keepTo(c: CanvasRenderingContext2D, part: Box | undefined): void {
    if (!part) return;
    const here = c.getTransform();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.beginPath();
    c.rect(part.left, part.top, part.right - part.left, part.bottom - part.top);
    c.clip();
    c.setTransform(here);
  }

  /**
   * Ground, coasts, rivers, and the groves and mountains that the large map has from far away.
   * With `part`, only there: a whole large world takes a third of a second.
   */
  #drawLand(part?: Box): void {
    const c = this.#open(this.#land);
    c.save();
    this.#keepTo(c, part);
    const { water, water2 } = this.#theme;
    const regions = this.#regionsIn(part);
    const known = regions.filter((r) => r.terrain);
    const dry = known.filter(({ terrain }) => terrain !== 'water');
    // Shows only at the ends of the rows, as every second one begins half a region later.
    const secret = this.#map.regions.some(({ fog }) => fog === 'hidden');
    c.fillStyle = secret ? this.#theme.fog2 : water;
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
    fill(c, dry, ({ cell, terrain }) => terrain && this.#theme[shadeOf(cell, terrain)]);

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

  /** Owners and fog over the land. With `part`, only there. */
  #drawWorld(part?: Box): void {
    const c = this.#open(this.#world);
    const regions = this.#regionsIn(part);
    const theme = this.#theme;
    c.save();
    this.#keepTo(c, part);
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
    c.restore();
    this.#drawn = '';
  }
}

/** A part of the small map, in its own pixels. */
interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
const touch = (a: Box, b: Box): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const around = (a: Box, b: Box): Box => ({
  left: Math.min(a.left, b.left),
  top: Math.min(a.top, b.top),
  right: Math.max(a.right, b.right),
  bottom: Math.max(a.bottom, b.bottom),
});
/** Fewer boxes that hold all of these. None of them touch. */
function join(...lists: (readonly Box[])[]): Box[] {
  const joined: Box[] = [];
  for (let box of lists.flat()) {
    for (let i = 0; i < joined.length; i++) {
      const other = joined[i];
      if (!other || !touch(box, other)) continue;
      box = around(box, other);
      joined.splice(i, 1);
      // The larger box may touch one that was looked at before.
      i = -1;
    }
    joined.push(box);
  }
  return joined;
}
/** How far what stands on a region may stick out of it. Mountains are the largest. */
const REACHES = 60;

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
  // Always in the same order, so that a part comes out like the whole.
  for (const [colour, group] of [...groups].sort(([a], [b]) => (a < b ? -1 : 1))) {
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
