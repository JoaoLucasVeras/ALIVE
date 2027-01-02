import type { Cell } from '@alive/hex';
import type { Texture } from 'pixi.js';
import { Container, Sprite } from 'pixi.js';
import type { Spot, WayOfLife } from './camp-life.ts';
import { MIDDLE_WAY, placeOf, propsOf, SCHOOL, seatOf, TRADER, visitorsOf } from './camp-life.ts';
import { centre } from './map-units.ts';
import { cosmeticRandom } from './sample-map.ts';
import type { Look } from './hard-land.ts';
import { USUAL_LOOK } from './hard-land.ts';
import { Builders } from './builders.ts';
import { Built } from './built.ts';
import type { MapHome } from './sample-map.ts';
import type { Climate } from './season-colours.ts';
import type { Layout } from './settlement-layout.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';
import type { SpriteName } from './sprites/catalogue.ts';
import { inClimate } from './sprites/seasonal.ts';
import { personAt, VISITOR } from './sprites/people.ts';

/** The mockup's Stone era camp. How it lives is in `camp-life.ts`. */
const TENTS = [
  [-34, -10, 1],
  [2, -26, 1.1],
  [36, -8, 1],
] as const;
const HUTS = [
  [-34, -50],
  [26, -56],
] as const;
/** Buildings farther up than this are behind every tent. */
const BEHIND = -36;
const SPARKS = [
  [-6, 0],
  [0, 2],
  [-3, -3],
] as const;
const PEOPLE = 10;
const VISITORS = 3;
const WALKING = 34; // map units a second
const STROLL = 4; // slower than this, the feet stay still

/** Where a person begins in their steps, so that nobody walks in step. */
const phaseOf = (person: number): number => {
  const random = cosmeticRandom(person * 77 + 5);
  random();
  return random() * 6.28;
};

interface Villager {
  sprite: Sprite;
  x: number;
  y: number;
  phase: number;
}

/** How far each hut is, from 0 to 1. */
export type HutProgress = readonly [first: number, second: number];
const POLES = ['hutPoles1', 'hutPoles2', 'hutPoles3'] as const;

export class CampView {
  readonly root = new Container();
  #atlas: Atlas;
  #climate: Climate | undefined;
  #look: Look;
  #way: WayOfLife = MIDDLE_WAY;
  /** Whether people go about their day. Before that they sit around the fire. */
  #living = true;
  /** Whether the ten people of the opening are here. */
  #ten = true;
  /** How far tents and fire are up, from 0 to 1. */
  #risen = 1;
  #huts: Sprite[];
  #tents: Sprite[];
  #fire: { glow: Sprite; wood: Sprite; flame: Sprite };
  #props = new Container();
  #growing: { sprite: Sprite; name: SpriteName }[] = [];
  #sparks: Sprite[];
  #visitors: Sprite[];
  #carried: Sprite;
  #torch: Sprite;
  #people: Villager[];
  /** People and buildings, so that people pass behind and in front. */
  #crowd = new Container({ sortableChildren: true });
  #built: Built;
  #builders: Builders;

  constructor(cell: Cell, atlas: Atlas, climate?: Climate, look = USUAL_LOOK) {
    this.#atlas = atlas;
    this.#climate = climate;
    const { x, y } = centre(cell);
    this.#look = (name, at) => look(name, { x: x + at.x, y: y + at.y });
    this.root.position.set(x, y);
    const add = (name: SpriteName, at: Spot, size?: number): Sprite =>
      this.root.addChild(this.#sprite(name, at, size));
    const fields = this.root.addChild(new Container());
    const back = this.root.addChild(new Container({ sortableChildren: true }));
    // What stands behind the tents is drawn behind them, as the mockup's huts are.
    this.#built = new Built(
      ({ flat, y }) => (flat ? fields : y < BEHIND ? back : this.#crowd),
      atlas,
      climate,
      this.#look,
    );
    this.#builders = new Builders(this.#crowd, atlas, { size: 1, first: 1 });
    this.#huts = HUTS.map((spot) => add('hut', spot));
    this.#tents = TENTS.map(([left, top, size]) => add('tent', [left, top], size));
    this.#fire = {
      glow: add('fireGlow', [0, 4]),
      wood: add('firewood', [0, 0]),
      flame: add('flame', [0, 5]),
    };
    this.root.addChild(this.#props);
    this.#sparks = SPARKS.map((spot) => add('spark', spot));
    this.#visitors = Array.from({ length: VISITORS }, (_, i) =>
      add(personAt(VISITOR + i, undefined), [0, 0]),
    );
    this.#carried = add('basket', [0, 0]);
    this.#torch = add('torchGlow', [0, 0]);
    this.root.addChild(this.#crowd);
    this.#people = Array.from({ length: PEOPLE }, (_, i) => {
      const [left, top] = placeOf(i, 0, this.#way);
      const sprite = this.#crowd.addChild(this.#sprite(personAt(i, undefined), [left, top]));
      return { sprite, x: left, y: top, phase: phaseOf(i) };
    });
    this.#furnish();
  }

  /** Sets up the camp for a way of life. People walk to their new places by themselves. */
  showLife(way: WayOfLife): void {
    if (way === this.#way) return;
    this.#way = way;
    this.#furnish();
  }

  /** Where its people walk. */
  get crowd(): Container {
    return this.#crowd;
  }

  /** The buildings that are not drawn to the end yet. */
  get rising(): ReadonlySet<number> {
    return this.#built.rising;
  }

  /**
   * People with real jobs take the place of the ten who act out a way of life, and of their visitors.
   */
  showTen(there: boolean): void {
    if (there === this.#ten) return;
    this.#ten = there;
    for (const { sprite } of this.#people) sprite.visible = there;
    this.#furnish();
  }

  /** Takes in what stands there and what goes up. Whatever stood there already stays. */
  build(layout: Layout, { underway = [], empty }: Pick<MapHome, 'underway' | 'empty'> = {}): void {
    this.#built.show(layout, underway, empty);
    this.#builders.know(layout.middles);
  }

  /** Shows every building as far as it really is, and nobody at work. */
  keepUp(): void {
    this.#built.keepUp();
    this.#builders.leave();
  }

  /** Its fields and bushes dry out or drown, and come back. */
  redress(): void {
    this.#built.redress();
    for (const { sprite, name } of this.#growing) {
      sprite.texture = this.#atlas.textures[this.#look(inClimate(name, this.#climate), sprite)];
    }
  }

  showHuts(progress: HutProgress): void {
    this.#huts.forEach((sprite, i) => {
      const done = progress[i] ?? 0;
      sprite.visible = done > 0;
      const poles = POLES[Math.min(2, Math.floor(done * 3))] ?? 'hutPoles1';
      sprite.texture = this.#textureOf(done < 1 ? poles : 'hut');
    });
  }

  /** For the opening: how far tents and fire are up, and whether people go about their day yet. */
  settle(risen: number, living: boolean): void {
    this.#risen = risen;
    for (const tent of this.#tents) tent.alpha = risen;
    this.#fire.glow.alpha = risen;
    this.#fire.wood.visible = this.#fire.flame.visible = risen > 0;
    if (living === this.#living) return;
    this.#living = living;
    this.#furnish();
  }

  /** For the opening: puts somebody on their way to the camp here, measured from the fire. */
  putPerson(person: number, [x, y]: Spot, walking: boolean, time: number): void {
    const villager = this.#people[person];
    if (villager) this.#place(villager, person, [x, y], walking, time);
  }

  /** Everybody goes on from where they were in another drawing of the same camp. */
  continueFrom(other: CampView): void {
    this.showLife(other.#way);
    this.#people.forEach((villager, i) => {
      const { x, y } = other.#people[i] ?? villager;
      this.#place(villager, i, [x, y], false, 0);
    });
  }

  /** `time` is how long the camp has been shown, in seconds. With `seconds` 0 everybody is there at once. */
  animate(time: number, seconds: number): void {
    this.#builders.animate(this.#built.open, time, seconds);
    this.#built.animate(seconds);
    const flicker = 1 + Math.sin(time * 9) * 0.12;
    const { glow, flame } = this.#fire;
    glow.scale.set(flicker / ATLAS_SCALE);
    flame.scale.set(1 / ATLAS_SCALE, (5 + 8 * flicker * this.#risen) / 13 / ATLAS_SCALE);

    this.#people.forEach((villager, i) => {
      const [toX, toY] = this.#living ? placeOf(i, time, this.#way) : seatOf(i);
      const away = Math.hypot(toX - villager.x, toY - villager.y);
      const share = seconds === 0 ? 1 : Math.min(1, (seconds * WALKING) / (away || 1));
      const at: Spot = [
        villager.x + (toX - villager.x) * share,
        villager.y + (toY - villager.y) * share,
      ];
      this.#place(villager, i, at, seconds > 0 && (away * share) / seconds > STROLL, time);
    });
    const { x = 0, y = 0 } = this.#people[TRADER] ?? {};
    this.#carried.position.set(x + 8, y + 2);
    this.#torch.position.set(x + 5, y - 9);

    const still = seconds === 0 && time === 0;
    this.#visitors.forEach((sprite, i) => {
      const along = still ? 0.6 : Math.min(1, Math.max(0, ((time * 0.11) % 1.4) - i * 0.07));
      const walking = along > 0 && along < 1 && seconds > 0;
      sprite.texture =
        this.#atlas.textures[personAt(VISITOR + i, walking ? time * 6 + i : undefined)];
      sprite.position.set(46 - 30 * along + i * 7, -92 + 46 * along);
    });
    const spread = still ? 0.6 : (time * 0.9) % 1;
    this.#sparks.forEach((sprite, i) => {
      const [left, top] = SPARKS[i] ?? SPARKS[0];
      sprite.position.set(SCHOOL[0] + left * (1 + spread), SCHOOL[1] - 3 + top - spread * 9);
      sprite.alpha = 1 - spread;
    });
  }

  #sprite(name: SpriteName, [x, y]: Spot, size = 1): Sprite {
    const sprite = new Sprite({ texture: this.#textureOf(name), x, y });
    sprite.scale.set(size / ATLAS_SCALE);
    return sprite;
  }

  #textureOf(name: SpriteName): Texture {
    return this.#atlas.textures[inClimate(name, this.#climate)];
  }

  #place(villager: Villager, person: number, [x, y]: Spot, walking: boolean, time: number): void {
    const phase = walking ? time * 6 + villager.phase : undefined;
    villager.x = x;
    villager.y = y;
    villager.sprite.texture = this.#atlas.textures[personAt(person, phase)];
    villager.sprite.position.set(x, y);
    villager.sprite.zIndex = y;
  }

  /** Puts everything in place that the way of life brings. */
  #furnish(): void {
    const way = this.#way;
    for (const old of this.#props.removeChildren()) old.destroy();
    this.#props.visible = this.#living;
    this.#growing = propsOf(way).map(({ name, at, size }) => ({
      sprite: this.#props.addChild(this.#sprite(name, at, size)),
      name,
    }));
    this.redress();
    const acted = this.#living && this.#ten;
    const visitors = visitorsOf(way);
    this.#visitors.forEach((sprite, i) => (sprite.visible = acted && i < visitors));
    for (const spark of this.#sparks) spark.visible = acted && way.learning === 2;
    this.#torch.visible = acted && way.neighbours === 0;
    this.#carried.visible = acted && way.neighbours === 1;
  }
}
