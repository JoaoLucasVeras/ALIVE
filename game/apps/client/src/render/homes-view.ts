import { cellToId } from '@alive/hex';
import { Container } from 'pixi.js';
import type { Camera } from './camera.ts';
import type { WayOfLife } from './camp-life.ts';
import type { HutProgress } from './camp-view.ts';
import { CampView } from './camp-view.ts';
import type { Look } from './hard-land.ts';
import { USUAL_LOOK } from './hard-land.ts';
import { centre, RADIUS } from './map-units.ts';
import type { MapHome, SampleMap } from './sample-map.ts';
import { hasJobs, HomeLife } from './home-life.ts';
import type { Climate } from './season-colours.ts';
import type { SeasonMoment } from './season.ts';
import { ALWAYS_SUMMER } from './season.ts';
import { layoutOf } from './settlement-layout.ts';
import { SmallCamp } from './small-camp.ts';
import type { Atlas } from './sprites/atlas.ts';
import type { StandingOn } from './work-spots.ts';

/** Homes fade out between these two zooms, as in mockup 0.2. */
const NO_HOMES = 0.27;
const ALL_HOMES = 0.34;

interface Drawn {
  /** What it is a drawing of. Another drawing takes its place when this is different. */
  what: string;
  home: MapHome;
  view: CampView | SmallCamp;
  /** Its people and smoke. Made when it is first seen from close by. */
  life?: HomeLife;
}

/**
 * Where people live: tents around a fire, what was built around them, and people at their jobs.
 * A place that appears, goes or moves is drawn without touching the others.
 */
export class HomesView {
  readonly root = new Container();
  #atlas: Atlas;
  #on: StandingOn;
  #look: Look;
  #map: SampleMap;
  #season = ALWAYS_SUMMER;
  #time = 0;
  /** Whether people are seen: from close by only. */
  #close = false;
  #homes = new Map<number, Drawn>();
  #way: WayOfLife | undefined;
  #huts: HutProgress | undefined;

  /** `on` tells what stands on a region, and `look` how it looks in a drought or flood. */
  constructor(map: SampleMap, atlas: Atlas, on: StandingOn, look = USUAL_LOOK) {
    this.#look = look;
    this.#map = map;
    this.#atlas = atlas;
    this.#on = on;
    this.update(map);
  }

  update(map: SampleMap): void {
    this.#map = map;
    const { size, homes } = map;
    const gone = new Set(this.#homes.keys());
    for (const home of homes) {
      const what = `${cellToId(size, home.cell)} ${home.first}`;
      const old = this.#homes.get(home.id);
      if (old?.what === what) {
        const { buildings, underway, more, empty } = old.home;
        const sameLand = more === home.more && empty === home.empty;
        if (buildings !== home.buildings || underway !== home.underway || !sameLand) {
          old.view.build(layoutOf(home, map), home);
        }
        old.home = home;
        if (old.view instanceof CampView) old.view.showTen(!hasJobs(home));
        gone.delete(home.id);
        continue;
      }
      old?.view.root.destroy({ children: true });
      gone.delete(home.id);
      const view = home.first ? this.#firstCamp(home) : this.#smallCamp(home);
      this.#homes.set(home.id, { what, home, view });
      view.build(layoutOf(home, map), home);
      // What was there before we looked is not built before our eyes.
      view.keepUp();
      this.root.addChild(view.root);
    }
    for (const id of gone) {
      this.#homes.get(id)?.view.root.destroy({ children: true });
      this.#homes.delete(id);
    }
  }

  /** Fields and bushes dry out or drown, and come back. */
  redress(): void {
    for (const { view } of this.#homes.values()) view.redress();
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

  /** In the cold more homes keep their fire going. */
  showSeason(season: SeasonMoment): void {
    this.#season = season;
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
    this.#close = camera.level === 'Close';
    for (const { view, life } of this.#homes.values()) {
      if (!this.#close || !view.root.visible) life?.hide();
    }
  }

  /** Finds ways for the people on the screen while `goOn` says so. Tells whether all are there. */
  prepare(goOn: () => boolean): boolean {
    if (!this.#close) return true;
    for (const drawn of this.#homes.values()) {
      const { home, view } = drawn;
      if (!view.root.visible) continue;
      if (!goOn()) return false;
      const fresh = !drawn.life;
      drawn.life ??= new HomeLife(home, this.#map, this.#on, view.crowd, this.#atlas);
      drawn.life.update(home, this.#map);
      const ready = drawn.life.prepare(this.#time, goOn);
      // While the game is paused nothing else puts them in their place.
      if (fresh || !ready) drawn.life.animate(this.#time, 0, this.#season, view.rising);
      if (!ready) return false;
    }
    return true;
  }

  animate(time: number, seconds: number): void {
    this.#time = time;
    for (const { view, life } of this.#homes.values()) {
      // People who are not on the screen walk on when it shows them again. Their buildings go on.
      if (!view.root.visible) view.keepUp();
      else {
        view.animate(time, seconds);
        if (this.#close) life?.animate(time, seconds, this.#season, view.rising);
      }
    }
  }

  /** Shows every building as far as it really is, for somebody who wants no movement. */
  keepUp(): void {
    for (const { view, life } of this.#homes.values()) {
      view.keepUp();
      if (this.#close && view.root.visible) life?.stand(this.#season);
    }
  }

  get #first(): CampView | undefined {
    for (const { view } of this.#homes.values()) if (view instanceof CampView) return view;
    return undefined;
  }

  #firstCamp(home: MapHome): CampView {
    const camp = new CampView(home.cell, this.#atlas, this.#climateOf(home), this.#look);
    camp.showTen(!hasJobs(home));
    if (this.#way) camp.showLife(this.#way);
    if (this.#huts) camp.showHuts(this.#huts);
    return camp;
  }

  #smallCamp(home: MapHome): SmallCamp {
    return new SmallCamp(home.id, home.cell, this.#atlas, this.#climateOf(home), this.#look);
  }

  #climateOf({ cell }: MapHome): Climate | undefined {
    return this.#map.regions[cellToId(this.#map.size, cell)]?.climate;
  }
}
