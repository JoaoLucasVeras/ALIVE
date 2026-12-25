import type { GridSize, Point } from '@alive/hex';
import { cellToId, idToCell, isInside, neighbours } from '@alive/hex';
import { Container, Graphics } from 'pixi.js';
import type { Theme } from '../theme.ts';
import type { BorderEdge, BorderLine } from './borders.ts';
import { borderLines } from './borders.ts';

/** Map units inside the edge of the land, and pixels on the screen. From the mockups. */
const INSET = 5;
const LINE = 2;
const DASH = 6;
const GAP = 4;

/** The dashed line around what the player picked, and the light one around what the mouse is on. */
export class Outline {
  readonly root = new Container();
  readonly #size: GridSize;
  #theme: Theme;
  #picked = { draw: new Graphics(), lines: [] as BorderLine[] };
  #pointed = { draw: new Graphics(), lines: [] as BorderLine[] };
  /** The zoom the lines are drawn for, as they keep their size on the screen. */
  #zoom = 1;

  constructor(size: GridSize, theme: Theme) {
    this.#size = size;
    this.#theme = theme;
    this.root.addChild(this.#pointed.draw, this.#picked.draw);
  }

  show(picked: readonly number[], pointed: number | undefined): void {
    this.#picked.lines = linesAround(this.#size, picked);
    const light = pointed === undefined || picked.includes(pointed) ? [] : [pointed];
    this.#pointed.lines = linesAround(this.#size, light);
    this.#draw();
  }

  paint(theme: Theme): void {
    this.#theme = theme;
    this.#draw();
  }

  follow(zoom: number): void {
    if (zoom === this.#zoom) return;
    this.#zoom = zoom;
    this.#draw();
  }

  #draw(): void {
    const { label } = this.#theme;
    const width = LINE / this.#zoom;
    const { draw } = this.#picked;
    draw.clear();
    const parts = this.#picked.lines.flatMap((line) =>
      dashes(line, DASH / this.#zoom, GAP / this.#zoom),
    );
    for (const part of parts) trace(draw, part);
    if (parts.length > 0) draw.stroke({ color: label, width, join: 'round' });

    const light = this.#pointed.draw.clear();
    for (const { points } of this.#pointed.lines) light.poly(points);
    if (this.#pointed.lines.length > 0) light.stroke({ color: label, width, alpha: 0.35 });
  }
}

function trace(draw: Graphics, points: readonly Point[]): void {
  points.forEach(({ x, y }, i) => (i ? draw.lineTo(x, y) : draw.moveTo(x, y)));
}

/** Lines around all these regions together, with none between them. */
export function linesAround(size: GridSize, regions: readonly number[]): BorderLine[] {
  const land = new Set(regions);
  const edges = regions.flatMap((id): BorderEdge[] => {
    const cell = idToCell(size, id);
    return neighbours(cell).flatMap((next, edge) =>
      isInside(size, next) && land.has(cellToId(size, next)) ? [] : [{ cell, edge }],
    );
  });
  return borderLines(edges, INSET);
}

/** Cuts a line into dashes. They go on around corners. */
export function dashes({ points, closed }: BorderLine, on: number, off: number): Point[][] {
  const [first] = points;
  if (!first) return [];
  const parts: Point[][] = [];
  let part: Point[] | undefined = [first];
  let left = on;
  let from = first;
  for (const to of [...points.slice(1), ...(closed ? [first] : [])]) {
    const long = Math.hypot(to.x - from.x, to.y - from.y);
    let done = 0;
    while (long - done > left) {
      done += left;
      const at = {
        x: from.x + ((to.x - from.x) * done) / long,
        y: from.y + ((to.y - from.y) * done) / long,
      };
      if (part) {
        parts.push([...part, at]);
        part = undefined;
      } else part = [at];
      left = part ? on : off;
    }
    left -= long - done;
    part?.push(to);
    from = to;
  }
  if (part && part.length > 1) parts.push(part);
  return parts;
}
