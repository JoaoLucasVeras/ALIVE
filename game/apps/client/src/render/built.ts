import type { Container, Texture } from 'pixi.js';
import { Sprite } from 'pixi.js';
import type { Look } from './hard-land.ts';
import { USUAL_LOOK } from './hard-land.ts';
import type { Climate } from './season-colours.ts';
import type { Underway } from './sample-map.ts';
import type { Layout, Part } from './settlement-layout.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';
import type { SpriteName } from './sprites/catalogue.ts';
import { stepsOfRising } from './sprites/going-up.ts';
import { inClimate } from './sprites/seasonal.ts';

/** From the point where a building is drawn to its foot, at size 1. */
const FOOT = 10;
/** Lower than anything that stands. */
const GROUND = -1000;
/** Seconds in which one step of a building gives way to the next. */
const FADE = 0.45;
/**
 * Seconds from the first stake until it stands, at normal speed. The rules can finish a house within
 * a day, and nobody could follow that. So the drawing is never faster than this.
 */
const TAKES: Partial<Record<SpriteName, number>> = { hut: 7, field: 12 };
const USUALLY = 10;
/** People leave their houses, and come back, one house after another: seconds between two. */
const NEXT_DOOR = 0.35;

/** One building, or the fields of one farm. */
export interface Work {
  readonly parts: readonly Part[];
  /** How much is really done, and how much is drawn, from 0 to 1. */
  done: number;
  shown: number;
  /** Nothing is drawn before somebody is there to begin. */
  begun: boolean;
  /** How long the drawing has waited for the real work, in seconds. */
  waited: number;
}
interface Drawing extends Work {
  /** Whether nobody lives there, and how it is drawn now. */
  empty: boolean;
  closed: boolean;
  /** Seconds until people have left it or moved in again. */
  turns: number;
  sprites: { now: Sprite | undefined; name: SpriteName | undefined }[];
}

/** The buildings and fields of one place. What is there already is never drawn anew. */
export class Built {
  #parentOf: (part: Part) => Container;
  #atlas: Atlas;
  #climate: Climate | undefined;
  #look: Look;
  #works = new Map<string, Drawing>();
  #fading: { sprite: Sprite; left: number }[] = [];

  /**
   * `look` says how a field looks in a drought or flood, by where it lies from the middle. The parents sort what stands on them, if they are crowds
   * that people walk through.
   */
  constructor(
    parentOf: (part: Part) => Container,
    atlas: Atlas,
    climate?: Climate,
    look: Look = USUAL_LOOK,
  ) {
    this.#look = look;
    this.#parentOf = parentOf;
    this.#climate = climate;
    this.#atlas = atlas;
  }

  /** Those not drawn to the end yet, in the order they were begun. */
  get open(): Work[] {
    return [...this.#works.values()].filter(({ shown }) => shown < 1);
  }

  /** Their places in the list of buildings. */
  get rising(): ReadonlySet<number> {
    return new Set(this.open.flatMap(({ parts: [part] }) => (part ? [part.of] : [])));
  }

  /** Takes in what stands there and what goes up. `animate` or `keepUp` draws it. */
  show({ fields, buildings, middles }: Layout, underway: readonly Underway[], empty = 0): void {
    const livedIn = middles.length - empty;
    const share = new Map(underway.map(({ at, done }) => [at, done]));
    const groups = new Map<number, Part[]>();
    for (const part of [...fields, ...buildings]) {
      const group = groups.get(part.of);
      if (group) group.push(part);
      else groups.set(part.of, [part]);
    }
    const gone = new Set(this.#works.keys());
    let turned = 1;
    for (const [of, parts] of [...groups].sort(([a], [b]) => a - b)) {
      const key = parts.flatMap(({ name, x, y, size }) => [name, x, y, size]).join();
      gone.delete(key);
      const done = share.get(of) ?? 1;
      const work = this.#works.get(key);
      const isEmpty = parts.some(({ name, on }) => name === 'hut' && on >= livedIn);
      if (!work) {
        const sprites = parts.map(() => ({ now: undefined, name: undefined }));
        const start = { done, shown: 0, begun: false, waited: 0 };
        const doors = { empty: isEmpty, closed: isEmpty, turns: 0 };
        this.#works.set(key, { parts, ...start, ...doors, sprites });
        continue;
      }
      if (work.empty !== isEmpty) {
        work.empty = isEmpty;
        work.turns = NEXT_DOOR * turned++;
      }
      if (done !== work.done) {
        work.done = done;
        work.waited = 0;
      }
    }
    for (const key of gone) {
      for (const { now } of this.#works.get(key)?.sprites ?? []) now?.destroy();
      this.#works.delete(key);
    }
  }

  /** Lets what is going up rise, as far as the real work has come. */
  animate(seconds: number): void {
    for (const work of this.#works.values()) {
      if (work.closed !== work.empty && (work.turns -= seconds) <= 0) {
        work.closed = work.empty;
        this.#draw(work, FADE);
      }
      if (work.shown < 1 && work.begun) {
        const takes = TAKES[work.parts[0]?.name ?? 'hut'] ?? USUALLY;
        if (work.shown >= work.done) work.waited += seconds;
        work.shown = Math.min(work.done, work.shown + seconds / takes);
        this.#draw(work, FADE);
      }
      for (const { now } of work.sprites) {
        if (now && now.alpha < 1) now.alpha = Math.min(1, now.alpha + seconds / FADE);
      }
    }
    this.#fading = this.#fading.filter((old) => {
      old.left -= seconds;
      // The next step is over it by then.
      old.sprite.alpha = Math.min(1, Math.max(0, old.left / (FADE / 2)));
      if (old.left <= 0) old.sprite.destroy();
      return old.left > 0;
    });
  }

  /** Draws everything as far as it really is, at once. */
  keepUp(): void {
    for (const work of this.#works.values()) {
      if (work.shown < work.done || !work.begun || work.closed !== work.empty) {
        work.begun = true;
        work.closed = work.empty;
        work.shown = work.done;
        this.#draw(work, 0);
      }
      for (const { now } of work.sprites) if (now) now.alpha = 1;
    }
    for (const { sprite } of this.#fading) sprite.destroy();
    this.#fading = [];
  }

  /** Fields dry out or drown, and come back. */
  redress(): void {
    for (const { parts, sprites } of this.#works.values()) {
      sprites.forEach(({ now, name }, i) => {
        const part = parts[i];
        if (now && name && part) now.texture = this.#textureOf(name, part);
      });
    }
  }

  #textureOf(name: SpriteName, at: Part): Texture {
    return this.#atlas.textures[this.#look(inClimate(name, this.#climate), at)];
  }

  #draw({ parts, shown, sprites, closed }: Drawing, fade: number): void {
    parts.forEach((part, i) => {
      const drawn = sprites[i];
      // The fields of a farm are dug one after the other.
      const step = stepAt(part.name, shown * parts.length - i, i === 0);
      const name = closed && step === part.name ? whenEmpty(part) : step;
      if (!drawn || drawn.name === name) return;
      if (drawn.now && fade > 0) this.#fading.push({ sprite: drawn.now, left: fade });
      else drawn.now?.destroy();
      drawn.name = name;
      drawn.now = name && this.#add(name, part, fade > 0 ? 0 : 1);
    });
  }

  #add(name: SpriteName, part: Part, alpha: number): Sprite {
    const { x, y, size, flat, turn = 0 } = part;
    const sprite = new Sprite({
      texture: this.#textureOf(name, part),
      x,
      y,
      rotation: turn,
      alpha,
    });
    sprite.scale.set(size / ATLAS_SCALE);
    sprite.zIndex = flat ? GROUND : y + FOOT * size;
    return this.#parentOf(part).addChild(sprite);
  }
}

/** How a house looks where nobody lives. */
const whenEmpty = ({ name }: Part): SpriteName => (name === 'hut' ? 'hutLeft' : name);

/** Which drawing shows a building of which this much is done. */
function stepAt(name: SpriteName, done: number, first: boolean): SpriteName | undefined {
  if (done >= 1) return name;
  if (done <= 0 && !first) return undefined;
  const steps = stepsOfRising(name);
  return steps[Math.floor(Math.max(0, done) * steps.length)];
}
