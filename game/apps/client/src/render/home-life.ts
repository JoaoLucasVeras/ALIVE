import type { Container } from 'pixi.js';
import { TEAMS } from './builders.ts';
import { atHome, countsOf, REST } from './crowd-counts.ts';
import { Crowd } from './crowd.ts';
import { HearthSmoke } from './hearth-smoke.ts';
import { PlaceGround } from './place-ground.ts';
import type { MapHome, SampleMap } from './sample-map.ts';
import type { SeasonMoment } from './season.ts';
import type { Atlas } from './sprites/atlas.ts';
import { tradeWays } from './trade-ways.ts';
import type { StandingOn } from './work-spots.ts';
import { regionsFor } from './work-spots.ts';

/** Whether the numbers say what its people do. The first camp acts out its way of life until then. */
export const hasJobs = ({ jobs }: MapHome): boolean => jobs !== undefined && jobs.length > 0;

/** What moves in a place besides its fire and builders: people with their jobs, and smoke. */
export class HomeLife {
  #on: StandingOn;
  #home: MapHome;
  #map: SampleMap;
  #here: PlaceGround;
  #crowd: Crowd;
  #smoke: HearthSmoke;
  #recipes: ReadonlySet<string> = new Set();
  /** What stood around the place when people chose where to work. */
  #around: readonly unknown[];

  constructor(home: MapHome, map: SampleMap, on: StandingOn, layer: Container, atlas: Atlas) {
    this.#home = home;
    this.#map = map;
    this.#on = on;
    this.#here = new PlaceGround(home, map);
    this.#around = this.#lookAround();
    this.#crowd = new Crowd(this.#here, on, layer, atlas);
    this.#smoke = new HearthSmoke(this.#here, atlas);
    layer.addChild(this.#smoke.root);
    this.#count();
  }

  update(home: MapHome, map: SampleMap): void {
    const sameMap = map === this.#map;
    const sameHome = home === this.#home;
    if (sameMap && sameHome) return;
    const before = this.#here;
    const sameLinks = map.roadLinks === this.#map.roadLinks;
    this.#home = home;
    this.#map = map;
    if (!sameHome || !sameLinks) this.#count();
    this.#here = new PlaceGround(home, map);
    const around = this.#lookAround();
    const sameLand = around.every((each, i) => each === this.#around[i]);
    const sameHouses = this.#here.layout === before.layout && home.empty === before.home.empty;
    if (sameLand && sameHouses) return;
    this.#around = around;
    this.#crowd.move(this.#here);
    if (!sameHouses) this.#smoke.move(this.#here);
  }

  prepare(time: number, goOn: () => boolean): boolean {
    return this.#crowd.prepare(time, goOn);
  }

  animate(time: number, seconds: number, season: SeasonMoment, rising: ReadonlySet<number>): void {
    this.#smoke.root.visible = true;
    this.#crowd.animate(time, seconds);
    this.#smoke.show(time, season, this.#recipes, rising);
  }

  /** For somebody who wants no movement: people stand at work, and smoke hangs over the roofs. */
  stand(season: SeasonMoment): void {
    this.#smoke.root.visible = true;
    this.#crowd.stand();
    this.#smoke.show(0, season, this.#recipes, new Set());
  }

  hide(): void {
    this.#crowd.hide();
    this.#smoke.root.visible = false;
  }

  /** For checking: where everybody is, seen from the fire. */
  get places(): Crowd['places'] {
    return this.#crowd.places;
  }

  #lookAround(): readonly unknown[] {
    const regions = regionsFor(this.#here, true);
    return [
      this.#map.flooded,
      ...regions.flatMap((region) => [region.terrain, region.rivers?.join(), this.#on(region)]),
    ];
  }

  #count(): void {
    const home = this.#home;
    const jobs = home.jobs ?? [];
    this.#recipes = new Set(jobs.flatMap((job) => (job.kind === 'craft' ? [job.recipe] : [])));
    if (home.first && !hasJobs(home)) return this.#crowd.show([]);
    // Those on the roads and beside new buildings are drawn there.
    const onRoads = tradeWays(this.#map).has(home.id);
    const building = 2 * Math.min(TEAMS, home.underway?.length ?? 0);
    let resting = 0;
    const counts = countsOf(atHome(home), jobs).filter(({ key, drawn }) => {
      if (key === 'build') resting += Math.max(0, drawn - building);
      if (key === REST) resting += drawn;
      const elsewhere = key === 'build' || key === 'road' || (key === 'haul' && onRoads);
      return key !== REST && !elsewhere;
    });
    this.#crowd.show([...counts, { key: REST, drawn: resting }]);
  }
}
