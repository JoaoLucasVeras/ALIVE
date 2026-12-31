import type { Container } from 'pixi.js';
import { Sprite } from 'pixi.js';
import type { Placed } from './dress.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';

/** From the point where a building is drawn to its foot, at size 1. */
const FOOT = 10;
/** Lower than anything that stands. */
const GROUND = -1000;

/** The buildings or fields of one place. What is there already is never drawn anew. */
export class Built {
  #parent: Container;
  #atlas: Atlas;
  #shown = new Map<string, Sprite>();

  /** The parent sorts what stands on it, if it is a crowd that people walk through. */
  constructor(parent: Container, atlas: Atlas) {
    this.#parent = parent;
    this.#atlas = atlas;
  }

  show(things: readonly Placed[]): void {
    const gone = new Set(this.#shown.keys());
    for (const { name, x, y, size, flat, turn = 0 } of things) {
      const key = [name, x, y, size].join();
      gone.delete(key);
      if (this.#shown.has(key)) continue;
      const sprite = new Sprite({ texture: this.#atlas.textures[name], x, y, rotation: turn });
      sprite.scale.set(size / ATLAS_SCALE);
      sprite.zIndex = flat ? GROUND : y + FOOT * size;
      this.#shown.set(key, this.#parent.addChild(sprite));
    }
    for (const key of gone) {
      this.#shown.get(key)?.destroy();
      this.#shown.delete(key);
    }
  }
}
