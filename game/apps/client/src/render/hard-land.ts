import type { Point } from '@alive/hex';
import type { Hardship } from '@alive/sim';
import { Container } from 'pixi.js';
import type { Theme } from '../theme.ts';
import { DryLand } from './dry-land.ts';
import { FloodWater } from './flood-water.ts';
import type { HardMoment } from './hard-times.ts';
import { hardMomentAt } from './hard-times.ts';
import { riverLines } from './rivers.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';
import type { Atlas } from './sprites/atlas.ts';
import type { SpriteName } from './sprites/catalogue.ts';
import { inHardTimes } from './sprites/hard-times.ts';

/** One drought or flood, as far as the player's people see it. */
interface Drawn {
  hard: Hardship;
  /** What its drawing depends on. */
  regions: readonly SampleRegion[];
  land: DryLand | FloodWater;
  now: string;
  /** How its plants look now. */
  plants: string;
}

/** Says how something looks that grows at a place on the map. */
export type Look = (name: SpriteName, at: Point) => SpriteName;
export const USUAL_LOOK: Look = (name) => name;

const keyOf = ({ kind, starts, ends }: Hardship): string => `${kind} ${starts} ${ends}`;

/** What droughts and floods do to the ground, and which plants look different for it. */
export class HardLand {
  /** What lies on the ground, under the rivers, and what lies over them. */
  readonly under = new Container();
  readonly over = new Container();
  #map: SampleMap;
  #atlas: Atlas;
  #theme: Theme;
  #days = 0;
  #far = false;
  #drawn = new Map<string, Drawn>();
  /** Where plants changed since somebody asked. */
  #changed = new Set<SampleRegion>();
  #flooded: ((at: Point) => boolean) | undefined;

  constructor(map: SampleMap, atlas: Atlas, theme: Theme) {
    this.#map = map;
    this.#atlas = atlas;
    this.#theme = theme;
    this.update(map);
  }

  /** Where flood water stands. Another function once that is different, and none without a flood. */
  get flooded(): ((at: Point) => boolean) | undefined {
    return this.#flooded;
  }

  /** Takes in a newer map. Only what changed there is made again. */
  update(map: SampleMap): void {
    const before = this.#map;
    this.#map = map;
    if (map.regions === before.regions && map.homes === before.homes && map !== before) return;
    const groups = new Map<string, SampleRegion[]>();
    for (const region of map.regions) {
      if (!region.hard) continue;
      const key = keyOf(region.hard);
      const group = groups.get(key);
      if (group) group.push(region);
      else groups.set(key, [region]);
    }
    const sameGround =
      riverLines(map) === riverLines(before) &&
      map.homes.every(({ buildings }, i) => buildings === before.homes[i]?.buildings);
    for (const [key, old] of this.#drawn) {
      const regions = groups.get(key);
      const same = regions?.length === old.regions.length && sameGround;
      if (same && regions.every(({ cell }, i) => cell === old.regions[i]?.cell)) {
        old.regions = regions;
        groups.delete(key);
        continue;
      }
      old.land.destroy();
      this.#drawn.delete(key);
      for (const region of regions ?? old.regions) this.#changed.add(region);
    }
    for (const [key, regions] of groups) {
      const [hard] = regions.flatMap((region) => region.hard ?? []);
      if (!hard) continue;
      const all = new Set(regions);
      const land =
        hard.kind === 'drought' ? new DryLand(all, map) : new FloodWater(all, map, this.#atlas);
      this.under.addChild(land.under);
      this.over.addChild(land.over);
      this.#drawn.set(key, { hard, regions, land, now: '', plants: '' });
    }
    this.#findWater();
    this.#show();
  }

  paint(theme: Theme): void {
    this.#theme = theme;
    for (const drawn of this.#drawn.values()) drawn.now = '';
    this.#show();
  }

  /** `days` since the game began, whole or not. */
  showDay(days: number): void {
    this.#days = days;
    this.#show();
  }

  showFar(far: boolean): void {
    this.#far = far;
    for (const { land } of this.#drawn.values()) if (land instanceof DryLand) land.showFar(far);
  }

  animate(time: number): void {
    for (const { land } of this.#drawn.values())
      if (land instanceof FloodWater) land.animate(time, !this.#far);
  }

  /** The regions whose plants look different since this was last asked. */
  takeChanged(): ReadonlySet<SampleRegion> {
    const changed = this.#changed;
    if (changed.size > 0) this.#changed = new Set();
    return changed;
  }

  /** The drawing of something that grows at a place. */
  look(name: SpriteName, at: Point): SpriteName {
    for (const { land } of this.#drawn.values()) {
      if (land instanceof DryLand) {
        if (land.isDry(at)) return inHardTimes(name, 'dry');
        continue;
      }
      const covered = land.covers(at);
      if (covered) return inHardTimes(name, covered === 'water' ? 'wet' : 'rich');
    }
    return name;
  }

  #show(): void {
    let other = false;
    for (const drawn of this.#drawn.values()) {
      const moment = hardMomentAt(drawn.hard, this.#days);
      const now = Object.values(moment).join();
      if (now === drawn.now) continue;
      drawn.now = now;
      drawn.land.show(moment, this.#theme);
      if (drawn.land instanceof DryLand) drawn.land.showFar(this.#far);
      const plants = plantsOf(moment);
      if (plants === drawn.plants) continue;
      drawn.plants = plants;
      other = true;
      for (const region of drawn.regions) this.#changed.add(region);
    }
    if (other) this.#findWater();
  }

  #findWater(): void {
    const floods = [...this.#drawn.values()].flatMap(({ land, now }) =>
      // The second number is the level.
      land instanceof FloodWater && now.split(',')[1] !== '0' ? [land] : [],
    );
    this.#flooded =
      floods.length > 0 ? (at) => floods.some((land) => land.covers(at) === 'water') : undefined;
  }
}

/** Plants change in few steps, as they are many. */
const plantsOf = ({ dry, level, sprouts }: HardMoment): string =>
  `${Math.round(dry * 8)} ${Math.round(level * 5)} ${sprouts}`;
