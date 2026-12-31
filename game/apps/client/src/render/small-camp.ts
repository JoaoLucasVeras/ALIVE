import type { Cell } from '@alive/hex';
import { Container, Sprite } from 'pixi.js';
import { centre } from './map-units.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';
import type { SpriteName } from './sprites/catalogue.ts';

/** From mockup 0.2: any camp of a band that is not its first. Measured from its middle. */
const THINGS: readonly [name: SpriteName, x: number, y: number, size: number][] = [
  ['tent', 4, -20, 0.9],
  ['tent', -24, -8, 0.9],
  ['tent', 30, -6, 0.9],
  ['basket', 24, 14, 0.9],
];
const GLOW = 0.8;

/** Tents around a fire. Its people come with the living map. */
export class SmallCamp {
  readonly root = new Container();
  #glow: Sprite;
  #flame: Sprite;
  /** So that no two fires flicker together. */
  #phase: number;

  constructor(id: number, cell: Cell, atlas: Atlas) {
    this.#phase = id;
    const { x, y } = centre(cell);
    this.root.position.set(x, y);
    const add = (name: SpriteName, left: number, top: number, size = 1): Sprite => {
      const sprite = new Sprite({ texture: atlas.textures[name], x: left, y: top });
      sprite.scale.set(size / ATLAS_SCALE);
      return this.root.addChild(sprite);
    };
    for (const thing of THINGS) add(...thing);
    this.#glow = add('fireGlow', 0, 6, GLOW);
    add('firewood', 0, 2);
    this.#flame = add('flame', 0, 7);
    this.animate(0);
  }

  animate(time: number): void {
    const flicker = 1 + Math.sin(time * 9 + this.#phase) * 0.12;
    this.#glow.scale.set((flicker * GLOW) / ATLAS_SCALE);
    this.#flame.scale.set(1 / ATLAS_SCALE, (5 + 8 * flicker) / 13 / ATLAS_SCALE);
  }
}
