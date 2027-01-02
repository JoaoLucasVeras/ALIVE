import type { Cell, Point } from '@alive/hex';
import { Color, Container, Graphics } from 'pixi.js';
import type { Theme } from '../theme.ts';
import type { Camera } from './camera.ts';
import { looksSame, regionsAround, regionsToRedraw } from './changes.ts';
import { centre, corners, RADIUS } from './map-units.ts';
import { shadeOf } from './ground-palette.ts';
import type { GroundPalette } from './ground-palette.ts';
import { placePatches } from './patches.ts';
import type { Piece, RedrawsInPieces } from './pieces.ts';
import { cutIntoPieces, isOnScreen, refill } from './pieces.ts';
import type { RiverLine } from './rivers.ts';
import { riverLines } from './rivers.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';

/** The size of the mockup's own map, so that one is a single piece. */
export const PIECE = { cols: 18, rows: 12 };
/** Slightly too large, so no gaps show between hexes. */
const GROWN = 0.6;
const ROUND = { cap: 'round', join: 'round' } as const;

/**
 * The two light bands along a coast, from mockup 0.2: how wide the line is, half of which the land
 * covers, and how much of the light colour it adds to what lies under it.
 */
export const BANDS = [
  { width: 44, light: 0.35 },
  { width: 20, light: 0.55 },
] as const;
/** The bands fade in between these two zooms, as in mockup 0.2. */
const NO_BANDS = 0.75;
const FULL_BANDS = 0.6;
/** Patches fade in from where the strategic view ends. */
const NO_PATCHES = 0.6;
const FULL_PATCHES = 0.7;

/** What droughts and floods lay under and over the rivers. */
type HardLayers = Record<'under' | 'over', Container>;

interface DrawnPiece {
  piece: Piece<SampleRegion>;
  /** Its land changed since it was drawn. */
  stale: boolean;
  water: Graphics;
  bands: Graphics[];
  ground: Graphics;
  patches: Graphics;
}

interface DrawnRiver extends Pick<Piece<never>, 'left' | 'top' | 'right' | 'bottom'> {
  line: RiverLine;
  body: Graphics;
  /** The light line in the middle, seen from nearer. */
  shine: Graphics;
}

/**
 * The land itself: ground, coasts, rivers and roads. A large world has thousands of regions, so it
 * is drawn in pieces that stay in the graphics card's memory. Only pieces on the screen are shown,
 * and a piece is drawn again only when its land changes.
 */
export class Terrain implements RedrawsInPieces {
  readonly root = new Container();
  #map: SampleMap;
  #theme: Theme;
  #palette: GroundPalette;
  #pieces: DrawnPiece[];
  #rivers: DrawnRiver[] = [];
  #layers = {
    water: new Container(),
    bands: BANDS.map(() => new Container()),
    ground: new Container(),
    patches: new Container(),
    rivers: new Container(),
    shine: new Container(),
    roads: { near: new Graphics(), far: new Graphics() },
  };
  /** How strong the coast bands were last drawn. */
  #strength = -1;

  /** The palette has the colours of the ground and the roads. */
  constructor(map: SampleMap, theme: Theme, palette: GroundPalette, hard?: HardLayers) {
    this.#map = map;
    this.#theme = theme;
    this.#palette = palette;
    const { water, bands, ground, patches, rivers, shine, roads } = this.#layers;
    this.root.addChild(water, ...bands, ground, patches);
    if (hard) this.root.addChild(hard.under);
    this.root.addChild(rivers, shine);
    if (hard) this.root.addChild(hard.over);
    this.root.addChild(roads.near, roads.far);
    this.#pieces = cutIntoPieces(map.regions, PIECE).map((piece) => ({
      piece,
      stale: false,
      water: water.addChild(new Graphics()),
      bands: bands.map((layer) => layer.addChild(new Graphics())),
      ground: ground.addChild(new Graphics()),
      patches: patches.addChild(new Graphics()),
    }));
    for (const piece of this.#pieces) this.#drawPiece(piece);
    drawRoads(roads.near, map, palette, 5);
    drawRoads(roads.far, map, palette, 3);
    this.#drawRivers();
  }

  /** Draws the water in a theme's colours. The ground follows the palette. */
  paint(theme: Theme): void {
    this.#theme = theme;
    this.#strength = -1;
    this.#drawRivers();
  }

  /**
   * Takes a map with more land or other ground. Rivers are drawn at once, and the pieces that differ
   * by `redrawNext`.
   */
  update(map: SampleMap): void {
    const before = this.#map;
    const redraw = regionsToRedraw(before, map, looksSame);
    this.#map = map;
    for (const drawn of this.#pieces) {
      refill(drawn.piece, map);
      if (redraw.size > 0 && drawn.piece.regions.some((region) => redraw.has(region)))
        drawn.stale = true;
    }
    if (riverLines(map) !== riverLines(before)) this.#drawRivers(true);
  }

  redrawNext(): boolean {
    const stale = this.#pieces.filter((piece) => piece.stale);
    const next = stale.find(({ ground }) => ground.visible) ?? stale[0];
    if (next) this.#drawPiece(next);
    return next !== undefined;
  }

  follow(camera: Camera): void {
    const { zoom, level } = camera;
    const { bands, patches, shine, roads } = this.#layers;
    const far = level === 'Strategic';
    const strength = part(zoom, NO_BANDS, FULL_BANDS);
    if (strength !== this.#strength) this.#tintBands(strength);
    for (const layer of bands) layer.visible = strength > 0;
    patches.alpha = part(zoom, NO_PATCHES, FULL_PATCHES);
    patches.visible = patches.alpha > 0;
    shine.visible = !far;
    roads.near.visible = !far;
    roads.far.visible = far;
    for (const { piece, water, bands: here, ground, patches: spots } of this.#pieces) {
      const visible = isOnScreen(piece, camera, BANDS[0].width / 2);
      for (const draw of [water, ...here, ground, spots]) draw.visible = visible;
    }
    for (const river of this.#rivers) {
      river.body.visible = river.shine.visible = isOnScreen(river, camera, river.line.width);
    }
  }

  #drawPiece(drawn: DrawnPiece): void {
    const { piece, water, bands, ground, patches } = drawn;
    drawn.stale = false;
    for (const draw of [water, ...bands, ground, patches]) draw.clear();
    let coast = false;
    for (const region of piece.regions) {
      const { cell, terrain, climate } = region;
      if (!terrain) continue;
      const wet = terrain === 'water';
      // With coastlines the land lies over the bands, and the bands over the water.
      const under = this.#map.coastlines && wet ? water : ground;
      const ink = this.#palette.ink(shadeOf(cell, terrain), climate);
      under.poly(corners(cell, RADIUS + GROWN)).fill(ink);
      if (wet) continue;
      const around = regionsAround(this.#map, cell);
      if (this.#map.coastlines) {
        around.forEach((other, edge) => {
          if (other?.terrain !== 'water') return;
          coast = true;
          for (const draw of bands) traceEdge(draw, cell, edge);
        });
      }
      const grounds = around.map((other) => other?.terrain);
      for (const { terrain: kind, shape, edge } of placePatches(region, grounds)) {
        // Grown over from next door, it has the shade of the ground there.
        const from = (edge !== undefined && around[edge]) || region;
        patches.poly(shape).fill(this.#palette.ink(shadeOf(from.cell, kind), from.climate));
      }
    }
    // White, so that the layer's tint is the colour.
    bands.forEach((draw, i) => {
      if (coast) draw.stroke({ color: '#ffffff', width: BANDS[i]?.width ?? 0, ...ROUND });
    });
  }

  /** With `keep`, rivers that run as before stay as they are. */
  #drawRivers(keep = false): void {
    const old = new Map(this.#rivers.map((river) => [JSON.stringify(river.line), river]));
    const { rivers, shine } = this.#layers;
    const { water, water2 } = this.#theme;
    this.#rivers = riverLines(this.#map).map((line) => {
      const { points, width } = line;
      const same = keep && old.get(JSON.stringify(line));
      if (same) {
        old.delete(JSON.stringify(line));
        return same;
      }
      const xs = points.map(({ x }) => x);
      const ys = points.map(({ y }) => y);
      return {
        line,
        body: rivers.addChild(drawRiver(points, width, water)),
        shine: shine.addChild(drawRiver(points, width / 4, water2)),
        left: Math.min(...xs),
        top: Math.min(...ys),
        right: Math.max(...xs),
        bottom: Math.max(...ys),
      };
    });
    for (const { body, shine: light } of old.values()) {
      body.destroy();
      light.destroy();
    }
  }

  /**
   * Lines that overlap would show through each other. So the bands are solid, in the colour that
   * the light one gives over the water.
   */
  #tintBands(strength: number): void {
    this.#strength = strength;
    let colour = this.#theme.water;
    BANDS.forEach(({ light }, i) => {
      colour = blend(colour, this.#theme.water2, light * strength);
      const layer = this.#layers.bands[i];
      if (layer) layer.tint = colour;
    });
  }
}

/** How far a zoom is on its way from one to another, from 0 to 1. */
const part = (zoom: number, from: number, to: number): number =>
  Math.min(1, Math.max(0, (zoom - from) / (to - from)));

function blend(under: string, over: string, alpha: number): string {
  const [a, b] = [new Color(under).toArray(), new Color(over).toArray()];
  return new Color(a.map((value, i) => value + ((b[i] ?? value) - value) * alpha)).toHex();
}

function traceEdge(draw: Graphics, cell: Cell, edge: number): void {
  const ends = corners(cell);
  const [from, to] = [ends[edge], ends[(edge + 1) % 6]];
  if (from && to) draw.moveTo(from.x, from.y).lineTo(to.x, to.y);
}

function drawRiver(points: readonly Point[], width: number, color: string): Graphics {
  const river = new Graphics();
  points.forEach(({ x, y }, i) => {
    const before = points[i - 1];
    if (!before) river.moveTo(x, y);
    else river.quadraticCurveTo(before.x, before.y, (before.x + x) / 2, (before.y + y) / 2);
  });
  const end = points.at(-1);
  if (end) river.lineTo(end.x, end.y);
  return river.stroke({ color, width, ...ROUND });
}

function drawRoads(
  draw: Graphics,
  { roads }: SampleMap,
  palette: GroundPalette,
  width: number,
): void {
  for (const road of roads) {
    road.map(centre).forEach(({ x, y }, i) => (i ? draw.lineTo(x, y) : draw.moveTo(x, y)));
    draw.stroke({ ...palette.ink('road'), width, ...ROUND });
  }
}
