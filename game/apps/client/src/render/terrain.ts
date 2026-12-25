import type { Cell, Point } from '@alive/hex';
import { cellToId, isInside, neighbours } from '@alive/hex';
import { Color, Container, Graphics } from 'pixi.js';
import { sameData } from '../session/same-data.ts';
import type { Theme } from '../theme.ts';
import type { Camera } from './camera.ts';
import { centre, corners, RADIUS } from './map-units.ts';
import { placePatches } from './patches.ts';
import type { Piece } from './pieces.ts';
import { cutIntoPieces, isOnScreen } from './pieces.ts';
import type { RiverLine } from './rivers.ts';
import { riverLines } from './rivers.ts';
import type { SampleMap, SampleRegion, Terrain as Ground } from './sample-map.ts';

/** The size of the mockup's own map, so that one is a single piece. */
export const PIECE = { cols: 18, rows: 12 };
/** Slightly too large, so no gaps show between hexes. */
const GROWN = 0.6;
const ROUND = { cap: 'round', join: 'round' } as const;

/**
 * The two light bands along a coast, from mockup 0.2: how wide the line is, half of which the land
 * covers, and how much of the light colour it adds to what lies under it.
 */
const BANDS = [
  { width: 44, light: 0.35 },
  { width: 20, light: 0.55 },
] as const;
/** The bands fade in between these two zooms, as in mockup 0.2. */
const NO_BANDS = 0.75;
const FULL_BANDS = 0.6;
/** Patches fade in from where the strategic view ends. */
const NO_PATCHES = 0.6;
const FULL_PATCHES = 0.7;

interface DrawnPiece {
  piece: Piece<SampleRegion>;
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
export class Terrain {
  readonly root = new Container();
  #map: SampleMap;
  #theme: Theme;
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

  constructor(map: SampleMap, theme: Theme) {
    this.#map = map;
    this.#theme = theme;
    const { water, bands, ground, patches, rivers, shine, roads } = this.#layers;
    this.root.addChild(water, ...bands, ground, patches, rivers, shine, roads.near, roads.far);
    this.#pieces = cutIntoPieces(map.regions, PIECE).map((piece) => ({
      piece,
      water: water.addChild(new Graphics()),
      bands: bands.map((layer) => layer.addChild(new Graphics())),
      ground: ground.addChild(new Graphics()),
      patches: patches.addChild(new Graphics()),
    }));
    this.paint(theme);
  }

  /** Draws everything in a theme's colours. */
  paint(theme: Theme): void {
    this.#theme = theme;
    this.#strength = -1;
    for (const piece of this.#pieces) this.#drawPiece(piece);
    this.#drawRivers();
    const { near, far } = this.#layers.roads;
    drawRoads(near.clear(), this.#map, theme, 5);
    drawRoads(far.clear(), this.#map, theme, 3);
  }

  /** Takes a map with more land or other ground. Only the pieces that differ are drawn again. */
  update(map: SampleMap): void {
    const before = this.#map;
    const changed = map.regions.filter((region, id) => !looksSame(region, before.regions[id]));
    this.#map = map;
    const pieces = cutIntoPieces(map.regions, PIECE);
    this.#pieces.forEach((drawn, i) => void (drawn.piece = pieces[i] ?? drawn.piece));
    if (changed.length === 0) return;
    // Coasts and patches depend on the regions next to them.
    const near = new Set<SampleRegion>();
    for (const region of changed) {
      near.add(region);
      for (const other of this.#around(region.cell)) if (other) near.add(other);
    }
    for (const drawn of this.#pieces) {
      if (drawn.piece.regions.some((region) => near.has(region))) this.#drawPiece(drawn);
    }
    this.#drawRivers();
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

  /** The regions across each edge, where they are on the map. */
  #around(cell: Cell): (SampleRegion | undefined)[] {
    const { size, regions } = this.#map;
    return neighbours(cell).map((next) =>
      isInside(size, next) ? regions[cellToId(size, next)] : undefined,
    );
  }

  #drawPiece({ piece, water, bands, ground, patches }: DrawnPiece): void {
    for (const draw of [water, ...bands, ground, patches]) draw.clear();
    let coast = false;
    for (const region of piece.regions) {
      const { cell, terrain } = region;
      if (!terrain) continue;
      const wet = terrain === 'water';
      // With coastlines the land lies over the bands, and the bands over the water.
      const under = this.#map.coastlines && wet ? water : ground;
      const colour = groundColour(cell, terrain, this.#theme);
      under.poly(corners(cell, RADIUS + GROWN)).fill(colour);
      if (wet) continue;
      const around = this.#around(cell);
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
        const from = (edge !== undefined && around[edge]?.cell) || cell;
        patches.poly(shape).fill(groundColour(from, kind, this.#theme));
      }
    }
    // White, so that the layer's tint is the colour.
    bands.forEach((draw, i) => {
      if (coast) draw.stroke({ color: '#ffffff', width: BANDS[i]?.width ?? 0, ...ROUND });
    });
  }

  #drawRivers(): void {
    for (const { body, shine } of this.#rivers) {
      body.destroy();
      shine.destroy();
    }
    const { rivers, shine } = this.#layers;
    const { water, water2 } = this.#theme;
    this.#rivers = riverLines(this.#map).map((line) => {
      const { points, width } = line;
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

/** Whether two regions have the same land. Who holds it and the fog are drawn elsewhere. */
function looksSame(a: SampleRegion, b: SampleRegion | undefined): boolean {
  if (a === b) return true;
  return (
    a.terrain === b?.terrain && sameData(a.patches, b?.patches) && sameData(a.rivers, b?.rivers)
  );
}

/** Three kinds of ground have a second shade, in every third region. */
function groundColour({ col, row }: Cell, terrain: Ground, theme: Theme): string {
  const second = (col + row) % 3 === 0;
  if (second && (terrain === 'plains' || terrain === 'desert' || terrain === 'tundra')) {
    return theme[`${terrain}2`];
  }
  return theme[terrain];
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

function drawRoads(draw: Graphics, { roads }: SampleMap, theme: Theme, width: number): void {
  for (const road of roads) {
    road.map(centre).forEach(({ x, y }, i) => (i ? draw.lineTo(x, y) : draw.moveTo(x, y)));
    draw.stroke({ color: theme.road, width, ...ROUND });
  }
}
