import type { Cell } from '@alive/hex';
import { Container, Sprite } from 'pixi.js';
import { Built } from './built.ts';
import { centre } from './map-units.ts';
import { Builders } from './builders.ts';
import type { Underway } from './sample-map.ts';
import type { Layout } from './settlement-layout.ts';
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
const BUILDER = 0.7;

/** Tents around a fire, and what was built around them. Its people come with the living map. */
export class SmallCamp {
  readonly root = new Container({ sortableChildren: true });
  #built: Built;
  #builders: Builders;
  #glow: Sprite;
  #flame: Sprite;
  /** So that no two fires flicker together. */
  #phase: number;

  constructor(id: number, cell: Cell, atlas: Atlas) {
    this.#phase = id;
    this.#built = new Built(() => this.root, atlas);
    this.#builders = new Builders(this.root, atlas, { size: BUILDER, first: id });
    const { x, y } = centre(cell);
    this.root.position.set(x, y);
    const add = (name: SpriteName, left: number, top: number, size = 1, depth = top): Sprite => {
      const sprite = new Sprite({ texture: atlas.textures[name], x: left, y: top, zIndex: depth });
      sprite.scale.set(size / ATLAS_SCALE);
      return this.root.addChild(sprite);
    };
    for (const thing of THINGS) add(...thing);
    // The light falls on the tents, and on no building in front of the fire.
    this.#glow = add('fireGlow', 0, 6, GLOW, 5);
    add('firewood', 0, 2, 1, 6);
    this.#flame = add('flame', 0, 7);
    this.animate(0);
  }

  /** Takes in what stands there and what goes up. Whatever stood there already stays. */
  build(layout: Layout, underway: readonly Underway[] = []): void {
    this.#built.show(layout, underway);
  }

  /** Shows every building as far as it really is, and nobody at work. */
  keepUp(): void {
    this.#built.keepUp();
    this.#builders.leave();
  }

  animate(time: number, seconds = 0): void {
    this.#builders.animate(this.#built.open, time, seconds);
    this.#built.animate(seconds);
    const flicker = 1 + Math.sin(time * 9 + this.#phase) * 0.12;
    this.#glow.scale.set((flicker * GLOW) / ATLAS_SCALE);
    this.#flame.scale.set(1 / ATLAS_SCALE, (5 + 8 * flicker) / 13 / ATLAS_SCALE);
  }
}
