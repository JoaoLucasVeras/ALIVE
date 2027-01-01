import { cellToId } from '@alive/hex';
import { Container } from 'pixi.js';
import type { Camera } from './camera.ts';
import type { WayOfLife } from './camp-life.ts';
import type { HutProgress } from './camp-view.ts';
import { CampView } from './camp-view.ts';
import { centre, RADIUS } from './map-units.ts';
import type { MapHome, SampleMap } from './sample-map.ts';
import { layoutOf } from './settlement-layout.ts';
import { SmallCamp } from './small-camp.ts';
import type { Atlas } from './sprites/atlas.ts';

/** Homes fade out between these two zooms, as in mockup 0.2. */
const NO_HOMES = 0.27;
const ALL_HOMES = 0.34;

interface Drawn {
  /** What it is a drawing of. Another drawing takes its place when this is different. */
  what: string;
  home: MapHome;
  view: CampView | SmallCamp;
}

/**
 * Where people live: the first home with its ten people, tents around a fire for every other, and
 * what was built around them.
 * A place that appears, goes or moves is drawn without touching the others.
 */
export class HomesView {
  readonly root = new Container();
  #atlas: Atlas;
  #homes = new Map<number, Drawn>();
  #way: WayOfLife | undefined;
  #huts: HutProgress | undefined;

  constructor(map: SampleMap, atlas: Atlas) {
    this.#atlas = atlas;
    this.update(map);
  }

  update(map: SampleMap): void {
    const { size, homes } = map;
    const gone = new Set(this.#homes.keys());
    for (const home of homes) {
      const what = `${cellToId(size, home.cell)} ${home.first}`;
      const old = this.#homes.get(home.id);
      if (old?.what === what) {
        const { buildings, underway } = old.home;
        if (buildings !== home.buildings || underway !== home.underway) {
          old.view.build(layoutOf(home, map), home.underway);
        }
        old.home = home;
        gone.delete(home.id);
        continue;
      }
      old?.view.root.destroy({ children: true });
      gone.delete(home.id);
      const view = home.first ? this.#firstCamp(home) : this.#smallCamp(home);
      this.#homes.set(home.id, { what, home, view });
      view.build(layoutOf(home, map), home.underway);
      // What was there before we looked is not built before our eyes.
      view.keepUp();
      this.root.addChild(view.root);
    }
    for (const id of gone) {
      this.#homes.get(id)?.view.root.destroy({ children: true });
      this.#homes.delete(id);
    }
  }

  /** The first camp acts out how its people live. */
  showLife(way: WayOfLife): void {
    this.#way = way;
    this.#first?.showLife(way);
  }

  showHuts(progress: HutProgress): void {
    this.#huts = progress;
    this.#first?.showHuts(progress);
  }

  /** People in the first camp go on from where they were in the opening. */
  continueFrom(camp: CampView): void {
    this.#first?.continueFrom(camp);
  }

  /** Shows the homes that the camera can see. */
  follow(camera: Camera): void {
    const { x, y, zoom, width, height } = camera;
    this.root.alpha = Math.min(1, Math.max(0, (zoom - NO_HOMES) / (ALL_HOMES - NO_HOMES)));
    const across = width / 2 / zoom + 3 * RADIUS;
    const down = height / 2 / zoom + 3 * RADIUS;
    for (const { home, view } of this.#homes.values()) {
      const at = centre(home.cell);
      view.root.visible = Math.abs(at.x - x) < across && Math.abs(at.y - y) < down;
    }
  }

  animate(time: number, seconds: number): void {
    for (const { view } of this.#homes.values()) {
      // People who are not on the screen walk on when it shows them again. Their buildings go on.
      if (view.root.visible) view.animate(time, seconds);
      else view.keepUp();
    }
  }

  /** Shows every building as far as it really is, for somebody who wants no movement. */
  keepUp(): void {
    for (const { view } of this.#homes.values()) view.keepUp();
  }

  get #first(): CampView | undefined {
    for (const { view } of this.#homes.values()) if (view instanceof CampView) return view;
    return undefined;
  }

  #firstCamp({ cell }: MapHome): CampView {
    const camp = new CampView(cell, this.#atlas);
    if (this.#way) camp.showLife(this.#way);
    if (this.#huts) camp.showHuts(this.#huts);
    return camp;
  }

  #smallCamp({ id, cell }: MapHome): SmallCamp {
    return new SmallCamp(id, cell, this.#atlas);
  }
}
