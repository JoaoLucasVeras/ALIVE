import type { Point } from '@alive/hex';
import { Container, Graphics, Sprite } from 'pixi.js';
import type { Theme } from '../theme.ts';
import { luckOf } from './dress.ts';
import type { HardMoment } from './hard-times.ts';
import { centre, HEX_WIDTH, RADIUS } from './map-units.ts';
import { nearPoints } from './near-points.ts';
import type { RiverPoint } from './river-course.ts';
import { courseOf, stretchesOf } from './river-course.ts';
import { riverLines } from './rivers.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';
import { mix, themeName } from './season-colours.ts';
import type { Circle } from './settlement-layout.ts';
import { layoutOf } from './settlement-layout.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';
import { HARD_COLOURS } from './sprites/hard-times.ts';

/** How strongly the soil covers the ground that shows through it. */
const SOIL = 0.52;
/** How far the water comes at least and how much farther at most, where nothing is in its way. */
const LEAST = 27;
const MORE = 34;
/** Where the flooded land ends, the water narrows over this distance. */
const NARROWS = 0.8 * HEX_WIDTH;
/** It reaches this far even beside a building. */
const BESIDE_HOMES = 12;
const SHORE = 4.5;
/** The fire and the tents of a camp. */
const CAMP: readonly Circle[] = [
  [0, 6, 24],
  [-34, -14, 14],
  [2, -31, 15],
  [36, -12, 14],
];
const ROUND = { cap: 'round', join: 'round' } as const;

interface FloodPoint extends RiverPoint {
  /** How far the water can come here. */
  reach: number;
}

/** A soft line of luck, so that the shore bends gently. */
function wave(at: number, line: number): number {
  const i = Math.floor(at);
  const t = at - i;
  const along = t * t * (3 - 2 * t);
  return luckOf(i, line, 7) * (1 - along) + luckOf(i + 1, line, 7) * along;
}

/** The land of one flood: water over the banks, and the soil it leaves. */
export class FloodWater {
  /** Under the river. */
  readonly under = new Container();
  readonly over = new Container();
  #water = new Graphics();
  #soil = new Graphics();
  #soilShape = new Graphics();
  #drifting = new Container();
  #stretches: FloodPoint[][];
  #near: (at: Point) => readonly FloodPoint[];
  #ripples: { sprite: Sprite; line: FloodPoint[]; start: number; side: number }[] = [];
  #now: HardMoment = { dry: 0, level: 0, soil: 0, sprouts: false };

  constructor(regions: ReadonlySet<SampleRegion>, map: SampleMap, atlas: Atlas) {
    const middles = nearPoints(
      [...regions].map(({ cell }) => centre(cell)),
      RADIUS * 1.12,
    );
    const isHere = (at: Point): boolean =>
      middles(at).some(({ x, y }) => Math.hypot(x - at.x, y - at.y) < RADIUS * 1.12);
    const dry = nearPoints(keptDry(map), 80);
    this.#stretches = riverLines(map).flatMap((line, i) => {
      const course = courseOf(line);
      return stretchesOf(course, isHere).map((stretch) => withReach(stretch, course, i, dry));
    });
    this.#near = nearPoints(this.#stretches.flat(), LEAST + MORE);
    this.#drawSoil();
    this.under.addChild(this.#soil, this.#soilShape);
    this.over.addChild(this.#water, this.#drifting);
    this.#stretches.forEach((stretch, n) => {
      const line = stretch.filter(({ reach }) => reach > 14);
      for (let i = 0; i < line.length / 3; i++) {
        const sprite = this.#drifting.addChild(new Sprite(atlas.textures.wave));
        sprite.scale.set(1 / ATLAS_SCALE);
        this.#ripples.push({ sprite, line, start: luckOf(i, n, 3), side: luckOf(i, n, 4) * 2 - 1 });
      }
    });
  }

  show(now: HardMoment, theme: Theme): void {
    const { level, soil } = now;
    const colours = HARD_COLOURS[themeName(theme)];
    this.#now = now;
    this.under.visible = soil > 0;
    this.over.visible = level > 0;
    this.#soil.tint = colours.silt;
    this.#soil.alpha = SOIL * soil;
    const water = this.#water.clear();
    if (level === 0) return;
    const cover = (more: number, color: string): void => {
      let any = false;
      for (const { x, y, reach, width } of this.#stretches.flat()) {
        if (reach * level <= width / 2) continue;
        water.circle(x, y, reach * level + more);
        any = true;
      }
      if (any) water.fill(color);
    };
    cover(SHORE, colours.shore);
    cover(0, colours.flood);
    // The river itself still shows as a stronger current.
    const color = mix(colours.flood, theme.water, 0.55 + 0.45 * (1 - level));
    for (const stretch of this.#stretches) {
      const width = (stretch[0]?.width ?? 0) * (1 + 0.5 * level);
      water.poly(stretch, false).stroke({ color, width, ...ROUND });
    }
  }

  /** Whether the water, or the soil it left, covers a place. */
  covers(at: Point): 'water' | 'sprouts' | undefined {
    const { level, soil, sprouts } = this.#now;
    const high = soil > 0 ? 1 : level;
    if (high === 0 || (soil > 0 && !sprouts)) return undefined;
    const isUnder = this.#near(at).some(
      ({ x, y, width, reach }) =>
        reach * high > width / 2 + 2 && Math.hypot(x - at.x, y - at.y) < reach * high - 1,
    );
    return isUnder ? (soil > 0 ? 'sprouts' : 'water') : undefined;
  }

  /** Small waves drift down the river. They are seen only from near. */
  animate(time: number, near: boolean): void {
    this.#drifting.visible = near;
    if (!near || !this.over.visible) return;
    for (const { sprite, line, start, side } of this.#ripples) {
      const way = (time * 0.018 + start) % 1;
      const i = Math.floor(way * line.length);
      const from = line[i] as FloodPoint;
      const to = line[Math.min(line.length - 1, i + 1)] as FloodPoint;
      const part = (way * line.length) % 1;
      const reach = from.reach * this.#now.level;
      sprite.visible = reach > 12;
      const turn = Math.atan2(to.y - from.y, to.x - from.x);
      const off = side * (reach - 9);
      sprite.position.set(
        from.x + (to.x - from.x) * part - Math.sin(turn) * off - 5,
        from.y + (to.y - from.y) * part + Math.cos(turn) * off,
      );
      sprite.alpha = Math.min(1, way * 8, (1 - way) * 8);
    }
  }

  destroy(): void {
    this.under.destroy({ children: true });
    this.over.destroy({ children: true });
  }

  /** One even colour in the shape of the water, so that its circles do not show through each other. */
  #drawSoil(): void {
    const wet = this.#stretches.flat().filter(({ reach, width }) => reach > width / 2);
    if (wet.length === 0) return;
    const far = LEAST + MORE;
    const [xs, ys] = [wet.map(({ x }) => x), wet.map(({ y }) => y)];
    const [left, top] = [Math.min(...xs) - far, Math.min(...ys) - far];
    const [wide, high] = [Math.max(...xs) + far - left, Math.max(...ys) + far - top];
    this.#soil.rect(left, top, wide, high).fill('#ffffff');
    for (const { x, y, reach } of wet) this.#soilShape.circle(x, y, reach);
    this.#soilShape.fill('#ffffff');
    this.#soil.mask = this.#soilShape;
  }
}

/** Water goes around tents, huts and their fire. */
function keptDry(map: SampleMap): (Point & { r: number })[] {
  return map.homes.flatMap((home) => {
    const middle = centre(home.cell);
    const built = layoutOf(home, map).buildings.map(({ x, y, size }): Circle => [
      x,
      y + 2,
      17 * size,
    ]);
    return [...CAMP, ...built].map(([x, y, r]) => ({ x: x + middle.x, y: y + middle.y, r: r + 3 }));
  });
}

function withReach(
  stretch: readonly RiverPoint[],
  course: readonly RiverPoint[],
  line: number,
  dry: (at: Point) => readonly (Point & { r: number })[],
): FloodPoint[] {
  const [first, last] = [stretch[0], stretch.at(-1)];
  return stretch.map((point) => {
    // Where the river itself begins or ends, the water does not narrow.
    const fromStart = first === course[0] ? Infinity : point.along - (first?.along ?? 0);
    const fromEnd = last === course.at(-1) ? Infinity : (last?.along ?? 0) - point.along;
    const open = Math.min(1, Math.min(fromStart, fromEnd) / NARROWS);
    const wanted = (LEAST + MORE * wave(point.along / 52, line)) * Math.sqrt(open);
    const free = Math.min(
      ...dry(point).map(({ x, y, r }) => Math.hypot(point.x - x, point.y - y) - r),
    );
    return { ...point, reach: Math.min(wanted, Math.max(open * BESIDE_HOMES, free)) };
  });
}
