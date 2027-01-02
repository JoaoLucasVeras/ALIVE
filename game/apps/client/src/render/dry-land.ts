import type { Point } from '@alive/hex';
import { Container, Graphics } from 'pixi.js';
import type { Theme } from '../theme.ts';
import { regionsAround } from './changes.ts';
import { luckOf } from './dress.ts';
import { drawCracks, FAR_CRACKS, NEAR_CRACKS } from './dry-cracks.ts';
import type { HardMoment } from './hard-times.ts';
import { centre, corners, RADIUS } from './map-units.ts';
import { nearPoints } from './near-points.ts';
import { measureRivers } from './near-rivers.ts';
import { patchShape } from './patches.ts';
import type { RiverPoint } from './river-course.ts';
import { courseOf, stretchesOf } from './river-course.ts';
import { riverLines } from './rivers.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';
import { themeName } from './season-colours.ts';
import { HARD_COLOURS } from './sprites/hard-times.ts';

const DUST = 0.72;
const CRACKS = 0.62;
const ROUND = { cap: 'round', join: 'round' } as const;

/** The land of one drought: dust, cracks, and a thin stream in a wide, pale river bed. */
export class DryLand {
  readonly under = new Container();
  readonly over = new Container();
  #dust = new Graphics();
  #near = new Graphics();
  #far = new Graphics();
  #bed = new Graphics();
  #stretches: RiverPoint[][];
  #middles: (at: Point) => readonly Point[];
  #dry = 0;

  constructor(regions: ReadonlySet<SampleRegion>, map: SampleMap) {
    this.#middles = nearPoints(
      [...regions].map(({ cell }) => centre(cell)),
      RADIUS,
    );
    for (const { cell } of regions) this.#dust.poly(corners(cell));
    for (const shape of fringesOf(regions, map)) this.#dust.poly(shape);
    this.#dust.fill({ color: '#ffffff', alpha: DUST });
    const toRiver = measureRivers(riverLines(map));
    drawCracks(this.#near, regions, toRiver, NEAR_CRACKS);
    drawCracks(this.#far, regions, toRiver, FAR_CRACKS);
    this.#stretches = riverLines(map).flatMap((line) =>
      stretchesOf(courseOf(line), (point) => this.#isWithin(point, RADIUS * 0.98)),
    );
    this.under.addChild(this.#dust, this.#near, this.#far);
    this.over.addChild(this.#bed);
  }

  show({ dry }: HardMoment, theme: Theme): void {
    const colours = HARD_COLOURS[themeName(theme)];
    this.#dry = dry;
    this.under.visible = this.over.visible = dry > 0;
    this.#dust.tint = colours.dust;
    this.#dust.alpha = dry;
    for (const cracks of [this.#near, this.#far]) {
      cracks.tint = colours.crack;
      cracks.alpha = (Math.max(0, dry - 0.25) / 0.75) * CRACKS;
    }
    this.#bed.clear();
    if (dry === 0) return;
    for (const [color, widthOf] of [
      [colours.bed, (width: number) => width + 1.5],
      [theme.water, (width: number) => width * (1 - 0.68 * dry)],
    ] as const) {
      for (const stretch of this.#stretches) {
        this.#bed
          .poly(stretch, false)
          .stroke({ color, width: widthOf(stretch[0]?.width ?? 0), ...ROUND });
      }
    }
  }

  showFar(far: boolean): void {
    this.#near.visible = !far;
    this.#far.visible = far;
  }

  /** Each plant dries at its own time, so that the land turns bit by bit. */
  isDry(at: Point): boolean {
    return (
      this.#dry >= 0.1 &&
      luckOf(Math.round(at.x), Math.round(at.y), 62) < this.#dry &&
      this.#isWithin(at, RADIUS * 0.96)
    );
  }

  destroy(): void {
    this.under.destroy({ children: true });
    this.over.destroy({ children: true });
  }

  #isWithin(at: Point, reach: number): boolean {
    return this.#middles(at).some(({ x, y }) => Math.hypot(x - at.x, y - at.y) < reach);
  }
}

/** At its border dry land grows a little into the land around it, as all ground does on the map. */
function fringesOf(regions: ReadonlySet<SampleRegion>, map: SampleMap): Point[][] {
  const shapes: Point[][] = [];
  for (const { cell } of regions) {
    let last = -2;
    regionsAround(map, cell).forEach((other, edge) => {
      if (!other?.terrain || other.terrain === 'water' || regions.has(other)) return;
      if (edge - last < 2 || luckOf(cell.col * 7 + edge, cell.row, 12) > 0.8) return;
      last = edge;
      const back = (edge + 3) % 6;
      const share = 0.07 + 0.11 * luckOf(edge, cell.col, cell.row);
      shapes.push(patchShape(other.cell, share, back, back / 6));
    });
  }
  return shapes;
}
