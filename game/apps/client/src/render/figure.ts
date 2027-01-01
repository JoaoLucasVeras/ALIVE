import { Container, Sprite } from 'pixi.js';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';
import type { Load, Tool } from './sprites/carried.ts';
import type { SpriteName } from './sprites/catalogue.ts';
import { personAt } from './sprites/people.ts';

export interface Pose {
  /** Where they are in their steps. Left out when they stand. */
  phase?: number | undefined;
  /** How far they bend forward. */
  lean?: number;
  tool?: Tool | undefined;
  /** How the tool is held. */
  turn?: number;
  load?: Load | undefined;
  /** Which way they look. */
  left: boolean;
}

/**
 * How a load is carried. Long things lie on the shoulder, baskets and fish are held in front, and
 * the rest is on the back.
 */
const HELD: Partial<Record<Load, readonly [x: number, y: number, turn: number]>> = {
  ...{ logs: [0, -6.4, -0.12], game: [0, -5.6, 0], fish: [3, 0.4, 0] },
  ...{ berries: [4.4, 0.4, 0], clay: [4.4, 0.4, 0], stoneLump: [4.4, 0.4, 0] },
};
const ON_THE_BACK = [-4.2, -2.4, -0.16] as const;

/** One person, with what they hold or carry. */
export class Figure {
  readonly root = new Container();
  look: number;
  #atlas: Atlas;
  #size: number;
  #body: Sprite;
  #tool = new Sprite();
  #load = new Sprite();

  constructor(atlas: Atlas, look: number, size: number) {
    this.#atlas = atlas;
    this.look = look;
    this.#size = size;
    this.#body = new Sprite(atlas.textures[personAt(look, undefined)]);
    this.root.scale.set(size);
    this.root.addChild(this.#body, this.#tool, this.#load);
    for (const part of [this.#body, this.#tool, this.#load]) part.scale.set(1 / ATLAS_SCALE);
  }

  pose({ phase, lean = 0, tool, turn = 0, load, left }: Pose): void {
    this.root.scale.x = left ? -this.#size : this.#size;
    this.#body.texture = this.#atlas.textures[personAt(this.look, phase)];
    this.#body.rotation = lean;
    this.#tool.visible = tool !== undefined && !load;
    if (tool) {
      this.#show(this.#tool, `tool:${tool}`);
      this.#tool.position.set(4 + lean * 4, -0.5);
      this.#tool.rotation = turn;
    }
    this.#load.visible = load !== undefined;
    if (load) {
      const [x, y, held] = HELD[load] ?? ON_THE_BACK;
      this.#show(this.#load, `load:${load}`);
      this.#load.position.set(x, y);
      this.#load.rotation = held;
    }
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }

  #show(sprite: Sprite, name: SpriteName): void {
    const texture = this.#atlas.textures[name];
    if (sprite.texture === texture) return;
    sprite.texture = texture;
    if (texture.defaultAnchor) sprite.anchor.copyFrom(texture.defaultAnchor);
  }
}
