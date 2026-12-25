import type { Cell } from '@alive/hex';
import { Container, Sprite } from 'pixi.js';
import { centre } from './map-units.ts';
import { cosmeticRandom } from './sample-map.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';
import type { SpriteName } from './sprites/catalogue.ts';
import { personAt, VISITOR } from './sprites/people.ts';

/**
 * The mockup's Stone era camp. Places, speeds and order are the mockup's, measured from the fire.
 * People act out their day for show; the simulation decides it later.
 */
const TENTS = [
  [-34, -10, 1],
  [2, -26, 1.1],
  [36, -8, 1],
] as const;
const HUTS = [
  [-34, -50],
  [26, -56],
] as const;
const BUSHES = [
  [-72, 30],
  [-86, 18],
  [-60, 46],
] as const;
/** From back to front. */
const GROVE = [
  [-78, -62],
  [-96, -50],
  [-66, -46],
  [-84, -34],
] as const;
const GROVE_TREES = ['leafyC', 'firA', 'leafyA', 'leafyB'] as const;
const STUMP = [-104, -32] as const;
const STORE = [58, 8] as const;
const BASKETS = [
  [0, 0],
  [11, 2],
  [5, 8],
] as const;
const SITE = [-14, 62] as const;

type Spot = readonly [x: number, y: number];
const WORKERS = [0, 1, 3, 5, 6, 8];
const CHILDREN = [4, 7];
const TRADER = 9;
const WALKING = 34; // map units a second
const STROLL = 4; // slower than this, the feet stay still

/** Back and forth between two spots. */
function sway(from: Spot, to: Spot, time: number, person: number, speed: number): Spot {
  const along = (1 - Math.cos(time * speed + person * 1.7)) / 2;
  return [from[0] + (to[0] - from[0]) * along, from[1] + (to[1] - from[1]) * along];
}

const seat = (person: number): Spot => {
  const angle = (person / 10) * 6.283;
  return [Math.cos(angle) * 25, 6 + Math.sin(angle) * 13];
};

/** Where someone wants to be: three gather berries, three build, children play, one fetches. */
function goal(person: number, time: number): Spot {
  const worker = WORKERS.indexOf(person);
  const bush = BUSHES[worker];
  if (bush) {
    const store: Spot = [STORE[0] - 14 - worker * 2, STORE[1] + 8];
    return sway([bush[0] + 9, bush[1] + 5 + worker], store, time, person, 0.42);
  }
  if (worker >= 0) {
    const angle = worker * 1.3;
    return [SITE[0] + Math.cos(angle) * 19, SITE[1] + 3 + Math.sin(angle) * 6];
  }
  if (CHILDREN.includes(person)) return sway([-48, 50], [-24, 26], time, person, 0.5);
  if (person === TRADER) return sway([50, -2], [74, -12], time, person, 0.35);
  return seat(person);
}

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
  #huts: Sprite[];
  #people: Villager[];
  #crowd = new Container({ sortableChildren: true });
  #visitor: Sprite;
  #carried: Sprite;
  #glow: Sprite;
  #flame: Sprite;

  constructor(cell: Cell, atlas: Atlas) {
    this.#atlas = atlas;
    const { x, y } = centre(cell);
    this.root.position.set(x, y);
    const add = (name: SpriteName, [left, top]: Spot, size = 1): Sprite => {
      const sprite = new Sprite({ texture: atlas.textures[name], x: left, y: top });
      sprite.scale.set(size / ATLAS_SCALE);
      return this.root.addChild(sprite);
    };
    this.#huts = HUTS.map((spot) => add('hut', spot));
    for (const [left, top, size] of TENTS) add('tent', [left, top], size);
    this.#glow = add('fireGlow', [0, 4]);
    add('firewood', [0, 0]);
    this.#flame = add('flame', [0, 5]);
    for (const spot of BUSHES) add('berryBush', spot);
    GROVE.forEach(([left, top], i) => {
      add(GROVE_TREES[i % GROVE_TREES.length] ?? 'leafyA', [left, top + 6], 1.05);
    });
    add('stump', STUMP);
    for (const [left, top] of BASKETS) add('basket', [STORE[0] + left, STORE[1] + top]);
    add('houseFrame', SITE);
    this.#visitor = add(personAt(VISITOR, undefined), [0, 0]);
    this.#carried = add('basket', [0, 0]);
    this.root.addChild(this.#crowd);

    const phaseOf = (person: number): number => {
      const random = cosmeticRandom(person * 77 + 5);
      random();
      return random() * 6.28;
    };
    this.#people = Array.from({ length: 10 }, (_, i) => {
      const [left, top] = goal(i, 0);
      const sprite = new Sprite({ texture: atlas.textures[personAt(i, undefined)] });
      sprite.scale.set(1 / ATLAS_SCALE);
      this.#crowd.addChild(sprite);
      return { sprite, x: left, y: top, phase: phaseOf(i) };
    });
  }

  showHuts(progress: HutProgress): void {
    this.#huts.forEach((sprite, i) => {
      const done = progress[i] ?? 0;
      sprite.visible = done > 0;
      const poles = POLES[Math.min(2, Math.floor(done * 3))] ?? 'hutPoles1';
      sprite.texture = this.#atlas.textures[done < 1 ? poles : 'hut'];
    });
  }

  /** `time` is how long the camp has been shown, in seconds. */
  animate(time: number, seconds: number): void {
    const { textures } = this.#atlas;
    const flicker = 1 + Math.sin(time * 9) * 0.12;
    this.#glow.scale.set(flicker / ATLAS_SCALE);
    this.#flame.scale.set(1 / ATLAS_SCALE, (5 + 8 * flicker) / 13 / ATLAS_SCALE);

    this.#people.forEach((villager, i) => {
      const [toX, toY] = goal(i, time);
      const away = Math.hypot(toX - villager.x, toY - villager.y);
      const share = seconds === 0 ? 1 : Math.min(1, (seconds * WALKING) / (away || 1));
      villager.x += (toX - villager.x) * share;
      villager.y += (toY - villager.y) * share;
      const walking = seconds > 0 && (away * share) / seconds > STROLL;
      const phase = walking ? time * 6 + villager.phase : undefined;
      villager.sprite.texture = textures[personAt(i, phase)];
      villager.sprite.position.set(villager.x, villager.y);
      villager.sprite.zIndex = villager.y;
    });
    const trader = this.#people[TRADER] as Villager;
    this.#carried.position.set(trader.x + 8, trader.y + 2);

    const along = seconds === 0 && time === 0 ? 0.6 : Math.min(1, (time * 0.11) % 1.4);
    const walking = along > 0 && along < 1 && seconds > 0;
    const phase = walking ? time * 6 : undefined;
    this.#visitor.texture = textures[personAt(VISITOR, phase)];
    this.#visitor.position.set(46 - 30 * along, -92 + 46 * along);
  }
}
