import { sameCell } from '@alive/hex';
import type { Point } from '@alive/hex';
import { Container } from 'pixi.js';
import type { Camera } from './camera.ts';
import { Figure } from './figure.ts';
import { PlaceGround } from './place-ground.ts';
import { footpath } from './road-course.ts';
import type { Line } from './road-line.ts';
import { measureLine, pointAt } from './road-line.ts';
import type { MapScout, SampleMap } from './sample-map.ts';
import type { Atlas } from './sprites/atlas.ts';

/** As large as those who carry goods, which are the same people. */
const SIZE = 0.7;
/** Those of `LOOKS` with a pack on their back. */
const WITH_PACK = [0, 3, 6, 9] as const;
/** How fast the drawing catches up with the world, which moves ten times a second. */
const CATCH_UP = 9;

interface Walker {
  scout: MapScout;
  figure: Figure;
  /** Undefined until it is worked out. */
  line: Line | undefined;
  /** How far along it they are drawn. */
  along: number;
}

/** Scouts on their way, where the world says they are. */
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
      const figure = old?.figure ?? this.#newFigure(scout);
      this.#walkers.set(scout.id, { scout, figure, line: undefined, along: 0 });
    }
    for (const id of gone) {
      this.#walkers.get(id)?.figure.destroy();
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
    return [...this.#walkers.values()].map(({ figure: { root } }) => ({ x: root.x, y: root.y }));
  }

  /** Where on their line they should be now. */
  #goal({ scout: { left, arrives }, line }: Walker): number {
    const share = (this.#day - left) / (arrives - left);
    return Math.min(1, Math.max(0, share)) * (line?.length ?? 0);
  }

  #show({ figure, line, along }: Walker, time: number, walking: boolean): void {
    if (!line) return;
    const { x, y, turn } = pointAt(line, along);
    figure.pose({ phase: walking ? time * 6 : undefined, left: Math.cos(turn) < 0 });
    figure.root.visible = true;
    figure.root.position.set(x, y);
    figure.root.zIndex = y;
  }

  #newFigure({ id, left }: MapScout): Figure {
    const look = WITH_PACK[(id + Math.round(left)) % WITH_PACK.length] ?? 0;
    const figure = new Figure(this.#atlas, look, SIZE);
    figure.root.visible = false;
    this.root.addChild(figure.root);
    return figure;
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
