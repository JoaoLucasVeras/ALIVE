import { cellToId } from '@alive/hex';
import { Container, Graphics } from 'pixi.js';
import type { Theme } from '../theme.ts';
import type { Camera } from './camera.ts';
import { zoomLevel } from './camera.ts';
import type { GroundPalette } from './ground-palette.ts';
import { isOnScreen } from './pieces.ts';
import type { Course } from './road-course.ts';
import { coursesOf } from './road-course.ts';
import { RoadCrew } from './road-crew.ts';
import type { Seen } from './road-look.ts';
import { drawRoad } from './road-look.ts';
import { RoadWork } from './road-work.ts';
import type { SampleMap } from './sample-map.ts';
import type { Atlas } from './sprites/atlas.ts';

const SEEN = { Strategic: 'far', Regional: 'near', Close: 'close' } as const;
/** Seconds in which a road that was cut fades from the map. */
const FADE = 1.2;
/** How far a bridge or a worker sticks out beside a road. */
const SPARE = 20;
/** From far away roads are drawn again when the zoom changed by this part. */
const ZOOMED = 0.04;

interface Drawn {
  course: Course;
  draw: Graphics;
  box: { left: number; top: number; right: number; bottom: number };
  /** Undefined when it has to be drawn again. */
  as: { seen: Seen; zoom: number } | undefined;
  crew?: RoadCrew;
  /** How strongly it is seen while it fades in or out. */
  strength: number;
}

/** The roads between places. What changed is laid bit by bit, and what was cut fades away. */
export class RoadsView {
  /** The roads lie on the ground, and the people who lay them walk among the trees. */
  readonly ground = new Container();
  readonly people = new Container({ sortableChildren: true });
  #atlas: Atlas;
  #theme: Theme;
  #palette: GroundPalette;
  #map: SampleMap;
  #work: RoadWork;
  #roads: Drawn[] = [];
  #fading: Drawn[] = [];
  #crews = 0;
  #camera: Pick<Camera, 'x' | 'y' | 'zoom' | 'width' | 'height'> | undefined;

  constructor(map: SampleMap, atlas: Atlas, theme: Theme, palette: GroundPalette) {
    this.#map = map;
    this.#atlas = atlas;
    this.#palette = palette;
    this.#theme = theme;
    this.#work = new RoadWork(map);
    this.update(map);
    // What was there before we looked is not laid before our eyes.
    this.keepUp();
  }

  paint(theme: Theme): void {
    this.#theme = theme;
    for (const road of [...this.#roads, ...this.#fading]) road.as = undefined;
    for (const road of this.#fading) road.draw.clear();
  }

  update(map: SampleMap): void {
    this.#map = map;
    const courses = coursesOf(map);
    const old = new Map(this.#roads.map((road) => [road.course.key, road]));
    if (courses.length === 0 && old.size === 0) return;
    const before = new Set(this.#roads.flatMap(({ course }) => course.links.map(({ id }) => id)));
    const gone: Drawn[] = [];
    const next = courses.map((course) => {
      const same = old.get(course.key);
      if (same?.course.points === course.points) {
        old.delete(course.key);
        if (same.course.links.some((link, i) => link !== course.links[i])) same.as = undefined;
        same.course = course;
        return same;
      }
      // A road that only runs another way takes the place of its old drawing softly.
      const known = course.links.some(({ id }) => before.has(id));
      return this.#open(course, known ? 0 : 1);
    });
    for (const road of old.values()) {
      // It fades as it was last seen.
      this.#show(road);
      gone.push(road);
    }
    this.#work.update(map);
    for (const road of gone) {
      road.crew?.leave();
      delete road.crew;
      this.#fading.push(road);
    }
    this.#roads = next;
  }

  /** Draws every road as far as it really is, at once. */
  keepUp(): void {
    for (const road of this.#fading) road.draw.destroy();
    this.#fading = [];
    for (const road of this.#roads) this.#finish(road);
  }

  animate(time: number, seconds: number): void {
    this.#fading = this.#fading.filter((road) => {
      road.strength -= seconds / FADE;
      road.draw.alpha = Math.max(0, road.strength);
      if (road.strength <= 0) road.draw.destroy();
      return road.strength > 0;
    });
    for (const road of this.#roads) {
      // Nobody waits for a road to be laid where nobody looks.
      if (!this.#isSeen(road)) {
        this.#finish(road);
        continue;
      }
      if (road.strength < 1) {
        road.strength = Math.min(1, road.strength + seconds / FADE);
        road.draw.alpha = road.strength;
      }
      const front = this.#work.advance(road.course, seconds);
      if (!front) {
        if (road.crew) road.as = undefined;
        road.crew?.leave();
        delete road.crew;
        continue;
      }
      road.as = undefined;
      road.crew ??= new RoadCrew(this.people, this.#atlas, this.#crews++);
      road.crew.work(road.course, front, this.#theme, time, seconds);
    }
  }

  /** Shows the roads that the camera can see. */
  follow(camera: Camera): void {
    const { x, y, zoom, width, height } = camera;
    this.#camera = { x, y, zoom, width, height };
    this.people.visible = camera.level !== 'Strategic';
    for (const road of this.#roads) {
      road.draw.visible = this.#isSeen(road);
      if (road.draw.visible) this.#show(road);
    }
  }

  #isSeen({ box }: Drawn): boolean {
    return this.#camera !== undefined && isOnScreen(box, this.#camera, SPARE);
  }

  #open(course: Course, strength: number): Drawn {
    const xs = course.points.map(({ x }) => x);
    const ys = course.points.map(({ y }) => y);
    const draw = this.ground.addChild(new Graphics());
    draw.alpha = strength;
    return {
      course,
      draw,
      as: undefined,
      strength,
      box: {
        left: Math.min(...xs),
        top: Math.min(...ys),
        right: Math.max(...xs),
        bottom: Math.max(...ys),
      },
    };
  }

  #finish(road: Drawn): void {
    if (this.#work.keepUp(road.course)) road.as = undefined;
    road.strength = road.draw.alpha = 1;
    road.crew?.leave();
    delete road.crew;
  }

  #show(road: Drawn): void {
    if (!this.#camera) return;
    const { zoom } = this.#camera;
    const seen = SEEN[zoomLevel(zoom)];
    const { as } = road;
    const near = seen !== 'far' || Math.abs(zoom / (as?.zoom ?? zoom) - 1) < ZOOMED;
    if (as?.seen === seen && near) return;
    road.as = { seen, zoom };
    const state = this.#work.stateOf(road.course);
    const [start] = road.course.cells;
    const region = start && this.#map.regions[cellToId(this.#map.size, start)];
    const ink = this.#palette.ink('road', region?.climate);
    drawRoad(road.draw.clear(), road.course, state, this.#theme, ink, road.as);
  }
}
