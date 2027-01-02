import { sameCell } from '@alive/hex';
import type { Point } from '@alive/hex';
import { Container } from 'pixi.js';
import type { Camera } from './camera.ts';
import { Figure } from './figure.ts';
import { PlaceGround } from './place-ground.ts';
import { footpath } from './road-course.ts';
import type { Line } from './road-line.ts';
import { beside, measureLine, pointAt } from './road-line.ts';
import type { MapScout, SampleMap } from './sample-map.ts';
import type { Atlas } from './sprites/atlas.ts';
import { TEN_WALKERS } from './ten-walkers.ts';

/** As large as those who carry goods, which are the same people. */
const SIZE = 0.7;
/** Those of `LOOKS` with a pack on their back. */
const WITH_PACK = [0, 3, 6, 9] as const;
/** Somebody on their own walks in the middle of the way. */
const ALONE = { side: 0, behind: 0 };
/** How fast the drawing catches up with the world, which moves ten times a second. */
const CATCH_UP = 9;

interface Walker {
  scout: MapScout;
  /** One, or all who walk together, the first in front. */
  figures: readonly Figure[];
  /** Undefined until it is worked out. */
  line: Line | undefined;
  /** The line to the region where this one begins. Those at the back are still on it. */
  before: Line | undefined;
  /** How far along it they are drawn. */
  along: number;
}

/** Scouts and settlers on their way, where the world says they are. */
export class ScoutsView {
  readonly root = new Container({ sortableChildren: true });
  #atlas: Atlas;
  #map: SampleMap;
  #walkers = new Map<number, Walker>();
  #day = 0;

  constructor(map: SampleMap, atlas: Atlas) {
    this.#atlas = atlas;
    this.#map = map;
    this.update(map);
  }

  update(map: SampleMap): void {
    this.#map = map;
    const gone = new Set(this.#walkers.keys());
    for (const scout of map.scouts ?? []) {
      gone.delete(scout.id);
      const old = this.#walkers.get(scout.id);
      if (old?.scout.left === scout.left) continue;
      const isNew = old?.scout.home !== scout.home || old.scout.people !== scout.people;
      if (isNew) for (const figure of old?.figures ?? []) figure.destroy();
      const figures = isNew ? this.#newFigures(scout) : old.figures;
      const goesOn = !isNew && sameCell(old.scout.to, scout.from);
      const before = goesOn ? old.line : undefined;
      this.#walkers.set(scout.id, { scout, figures, line: undefined, before, along: 0 });
    }
    for (const id of gone) {
      for (const figure of this.#walkers.get(id)?.figures ?? []) figure.destroy();
      this.#walkers.delete(id);
    }
  }

  /** The time of the world, in days since the game began, whole or not. */
  showDay(days: number): void {
    this.#day = days;
  }

  follow(camera: Camera): void {
    this.root.visible = camera.level !== 'Strategic';
  }

  /** Works out ways while `goOn` says so. Tells whether all are there. */
  prepare(goOn: () => boolean): boolean {
    for (const walker of this.#walkers.values()) {
      if (walker.line) continue;
      if (!goOn()) return false;
      walker.line = this.#lineOf(walker.scout);
      walker.along = this.#goal(walker);
      this.#show(walker, 0, false);
    }
    return true;
  }

  /** With `still` nobody moves their feet. */
  animate(time: number, seconds: number, still = false): void {
    for (const walker of this.#walkers.values()) {
      const away = this.#goal(walker) - walker.along;
      walker.along += still ? away : away * Math.min(1, seconds * CATCH_UP);
      this.#show(walker, time, !still && seconds > 0 && Math.abs(away) > 0.05);
    }
  }

  /** For checking: where everybody is on the map. */
  get places(): Point[] {
    return [...this.#walkers.values()].flatMap(({ figures }) =>
      figures.filter(({ root }) => root.visible).map(({ root: { x, y } }) => ({ x, y })),
    );
  }

  /** Where on their line they should be now. */
  #goal({ scout: { left, arrives }, line }: Walker): number {
    const share = (this.#day - left) / (arrives - left);
    return Math.min(1, Math.max(0, share)) * (line?.length ?? 0);
  }

  #show({ figures, line, before, along }: Walker, time: number, walking: boolean): void {
    if (!line) return;
    figures.forEach((figure, i) => {
      const { side, behind } = (figures.length > 1 && TEN_WALKERS[i]) || ALONE;
      const at = along - behind;
      const [way, there] = at < 0 && before ? [before, before.length + at] : [line, at];
      // Those who have not left the store yet are not seen on the way.
      figure.root.visible = there >= 0;
      const { turn } = pointAt(way, there);
      const { x, y } = beside(way, there, side);
      figure.pose({ phase: walking ? time * 6 + i : undefined, left: Math.cos(turn) < 0 });
      figure.root.position.set(x, y);
      figure.root.zIndex = y;
    });
  }

  #newFigures({ id, left, people = 1 }: MapScout): Figure[] {
    const looks =
      people > 1
        ? // The same ten as in the opening.
          TEN_WALKERS.slice(0, people).map((_, i) => i)
        : [WITH_PACK[(id + Math.round(left)) % WITH_PACK.length] ?? 0];
    return looks.map((look) => {
      const figure = new Figure(this.#atlas, look, SIZE);
      figure.root.visible = false;
      this.root.addChild(figure.root);
      return figure;
    });
  }

  /** From the middle of one region to that of the next, and at home from and to the store. */
  #lineOf({ from, to, home: id }: MapScout): Line {
    const line = footpath(from, to, this.#map);
    const home = this.#map.homes.find((each) => each.id === id);
    if (!home) return line;
    const here = new PlaceGround(home, this.#map);
    const { middle, store } = here;
    const inside = (end: Point | undefined): Point[] =>
      end
        ? here
            .way(store, { x: end.x - middle.x, y: end.y - middle.y })
            .points.map(({ x, y }) => ({ x: x + middle.x, y: y + middle.y }))
        : [];
    const { points } = line;
    if (sameCell(from, home.cell)) return measureLine([...inside(points[0]), ...points.slice(1)]);
    if (!sameCell(to, home.cell)) return line;
    return measureLine([...points.slice(0, -1), ...inside(points.at(-1)).reverse()]);
  }
}
