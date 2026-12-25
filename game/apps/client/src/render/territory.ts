import type { Point } from '@alive/hex';
import { Container, Graphics } from 'pixi.js';
import type { Theme } from '../theme.ts';
import type { BorderEdge } from './borders.ts';
import { borderEdges, borderLines, insideEdge } from './borders.ts';
import type { Camera } from './camera.ts';
import { regionsToRedraw } from './changes.ts';
import { corners } from './map-units.ts';
import type { Mark } from './peoples.ts';
import { peopleColour, peopleMark } from './peoples.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';

/** How far inside the edge of its land a people's border runs, from mockup 0.2. */
const LINE_INSET = 2;
/** From far away everything is wider, so that it still shows. */
const NEAR = { line: 3, mark: 5.2, inset: 13 };
const FAR = { line: 5, mark: 9, inset: 18 };
/** How strongly the land of a band is coloured. */
const BAND_TINT = 0.1;

interface Country {
  tint: Graphics;
  near: Graphics;
  far: Graphics;
}

/** Who holds what: a light colour over each people's land, and a border with its own marks. */
export class Territory {
  /** Lies on the land, under homes and people. */
  readonly tints = new Container();
  /** Lies over homes, and under the fog. */
  readonly lines = new Container();
  #map: SampleMap;
  #theme: Theme;
  #countries = new Map<number, Country>();

  constructor(map: SampleMap, theme: Theme) {
    this.#map = map;
    this.#theme = theme;
    // The colour of a band lies over its camp, as in the mockup.
    if (map.bands) this.lines.addChild(this.tints);
    this.paint(theme);
  }

  paint(theme: Theme): void {
    this.#theme = theme;
    this.#draw(ownersIn(this.#map.regions));
  }

  /** Takes a map where land may have other owners. Only the peoples it concerns are drawn again. */
  update(map: SampleMap): void {
    const before = this.#map;
    this.#map = map;
    const changed = [...regionsToRedraw(before, map, heldSame)];
    const old = before.regions.filter((region, id) => !heldSame(region, map.regions[id]));
    this.#draw(new Set([...ownersIn(changed), ...ownersIn(old)]));
  }

  follow({ zoom, level }: Camera): void {
    const alpha = this.#map.bands ? BAND_TINT : tintAt(zoom);
    const far = level === 'Strategic';
    for (const country of this.#countries.values()) {
      country.tint.alpha = alpha;
      country.near.visible = !far;
      country.far.visible = far;
    }
  }

  #draw(peoples: ReadonlySet<number>): void {
    if (peoples.size === 0) return;
    const land = new Map<number, SampleRegion[]>([...peoples].map((civ) => [civ, []]));
    for (const region of this.#map.regions) {
      if (typeof region.owner === 'number') land.get(region.owner)?.push(region);
    }
    for (const [civ, regions] of land) {
      const { tint, near, far } = this.#countryOf(civ);
      for (const draw of [tint, near, far]) draw.clear();
      if (regions.length === 0) continue;
      const color = peopleColour(this.#theme, civ);
      for (const { cell } of regions) tint.poly(corners(cell));
      tint.fill(color);
      const edges = borderEdges(this.#map, regions, civ);
      const mark = this.#map.bands ? undefined : peopleMark(civ);
      drawBorder(near, edges, color, NEAR, mark);
      drawBorder(far, edges, color, FAR, mark);
    }
  }

  #countryOf(civ: number): Country {
    let country = this.#countries.get(civ);
    if (!country) {
      country = {
        tint: this.tints.addChild(new Graphics()),
        near: this.lines.addChild(new Graphics()),
        far: this.lines.addChild(new Graphics()),
      };
      this.#countries.set(civ, country);
    }
    return country;
  }
}

function ownersIn(regions: Iterable<SampleRegion>): Set<number> {
  const owners = new Set<number>();
  for (const { owner } of regions) if (typeof owner === 'number') owners.add(owner);
  return owners;
}

/** Whether the borders of two regions are the same. Unseen land has none. */
export const heldSame = (a: SampleRegion, b: SampleRegion | undefined): boolean =>
  a === b || (a.owner === b?.owner && (a.fog === 'clear') === (b?.fog === 'clear'));

/** How strongly land is coloured: more from far away. The numbers are mockup 0.2's. */
export function tintAt(zoom: number): number {
  if (zoom > 0.9) return 0.1;
  if (zoom > 0.55) return 0.38 - (0.28 * (zoom - 0.55)) / 0.35;
  return 0.5 - 0.12 * Math.max(0, (zoom - 0.2) / 0.35);
}

function drawBorder(
  draw: Graphics,
  edges: readonly BorderEdge[],
  color: string,
  size: typeof NEAR,
  mark: Mark | undefined,
): void {
  for (const { points, closed } of borderLines(edges, LINE_INSET)) {
    points.forEach(({ x, y }, i) => (i ? draw.lineTo(x, y) : draw.moveTo(x, y)));
    if (closed) draw.closePath();
  }
  draw.stroke({ color, width: size.line, cap: 'round', join: 'round' });
  if (!mark) return;
  for (const edge of edges) {
    const { at, way } = insideEdge(edge, size.inset);
    drawMark(draw, mark, at, way, size.mark, color);
  }
}

/** Shapes made of corners, from -1 to 1: along the border, and then into the land. */
const SHAPES: Readonly<Partial<Record<Mark, readonly (readonly [number, number])[]>>> = {
  triangle: [
    [-1.1, -0.8],
    [1.1, -0.8],
    [0, 1.2],
  ],
  square: [
    [-0.9, -0.9],
    [0.9, -0.9],
    [0.9, 0.9],
    [-0.9, 0.9],
  ],
  bar: [
    [-2.2, -0.4],
    [2.2, -0.4],
    [2.2, 0.4],
    [-2.2, 0.4],
  ],
  diamond: [
    [0, -1.35],
    [0.85, 0],
    [0, 1.35],
    [-0.85, 0],
  ],
};

function drawMark(draw: Graphics, mark: Mark, at: Point, way: Point, size: number, color: string) {
  const put = ([along, into]: readonly [number, number]): Point => ({
    x: at.x + (-way.y * along + way.x * into) * size,
    y: at.y + (way.x * along + way.y * into) * size,
  });
  const line = (...ends: (readonly [number, number])[]): void => {
    ends.map(put).forEach(({ x, y }, i) => (i ? draw.lineTo(x, y) : draw.moveTo(x, y)));
  };
  const stroke = { color, width: size * 0.55, cap: 'round', join: 'round' } as const;
  const shape = SHAPES[mark];
  if (shape) draw.poly(shape.map(put)).fill(color);
  else if (mark === 'dot') draw.circle(at.x, at.y, size * 0.9).fill(color);
  else if (mark === 'ring') draw.circle(at.x, at.y, size * 0.85).stroke(stroke);
  else if (mark === 'cross') {
    line([-0.9, -0.9], [0.9, 0.9]);
    line([-0.9, 0.9], [0.9, -0.9]);
    draw.stroke(stroke);
  } else {
    line([-1.1, -0.6], [0, 0.7], [1.1, -0.6]);
    draw.stroke(stroke);
  }
}
