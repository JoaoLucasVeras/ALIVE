import type { Container } from 'pixi.js';
import { Graphics, Sprite } from 'pixi.js';
import type { Theme } from '../theme.ts';
import type { Line } from './road-line.ts';
import { beside } from './road-line.ts';
import { drawCarried } from './road-look.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';
import { personAt } from './sprites/people.ts';

/** Who they are. All grown up, as children do not lay roads. */
const LOOKS = [
  [1, 5, 3],
  [6, 2, 8],
] as const;
const SIZE = 0.7;
const WALKING = 30; // map units a second
/** How far back the carrier walks for the next stone. */
const FETCH = 75;
/** The carrier stays this far behind the two at the front. */
const BEHIND = 6;

/** Where a road is being laid, as distances from its start. */
export interface Front {
  /** Where this work began, and how far it has come. */
  from: number;
  at: number;
  /** Cut stone is carried where a road is paved. */
  cut: boolean;
}

/**
 * Three people who lay a road: two at its end, and one who brings stones along the finished part.
 * They are part of the picture; who really works is decided by the simulation.
 */
export class RoadCrew {
  #atlas: Atlas;
  #people: Sprite[];
  #looks: readonly [number, number, number];
  #stone = new Graphics();
  #cut: boolean | undefined;
  #theme: Theme | undefined;
  /** How far behind the front the carrier is, and whether the stone is on its way. */
  #behind = BEHIND;
  #carrying = false;

  constructor(crowd: Container, atlas: Atlas, number: number) {
    this.#atlas = atlas;
    this.#looks = LOOKS[number % LOOKS.length] ?? LOOKS[0];
    this.#people = this.#looks.map((look) => {
      const sprite = new Sprite({ texture: atlas.textures[personAt(look, undefined)] });
      sprite.scale.set(SIZE / ATLAS_SCALE);
      return crowd.addChild(sprite);
    });
    crowd.addChild(this.#stone);
  }

  work(line: Line, { from, at, cut }: Front, theme: Theme, time: number, seconds: number): void {
    if (cut !== this.#cut || theme !== this.#theme) {
      drawCarried(this.#stone.clear(), theme, cut);
      this.#cut = cut;
      this.#theme = theme;
    }
    const way = at < from ? -1 : 1;
    const beat = (speed: number, start: number): number =>
      Math.abs(Math.sin(time * speed + start)) * 0.9;
    this.#put(0, line, at + 4 * way, -7, beat(6, 0));
    this.#put(1, line, at - way, 7.5, beat(5, 1));

    const farthest = Math.min(FETCH, Math.abs(at - from));
    this.#behind += (this.#carrying ? -1 : 1) * WALKING * seconds;
    if (this.#behind >= farthest) this.#carrying = true;
    else if (this.#behind <= BEHIND) this.#carrying = false;
    this.#behind = Math.max(BEHIND, Math.min(farthest, this.#behind));
    const { x, y } = this.#put(2, line, at - this.#behind * way, 1, time * 7);
    this.#stone.visible = this.#carrying;
    this.#stone.position.set(x, y - 12.5);
    this.#stone.zIndex = y + 0.1;
  }

  leave(): void {
    for (const each of [...this.#people, this.#stone]) each.destroy();
  }

  #put(i: 0 | 1 | 2, line: Line, along: number, side: number, phase: number) {
    const at = beside(line, along, side);
    const sprite = this.#people[i];
    if (sprite) {
      sprite.texture = this.#atlas.textures[personAt(this.#looks[i], phase)];
      sprite.position.set(at.x, at.y - 3);
      sprite.zIndex = at.y;
    }
    return at;
  }
}
