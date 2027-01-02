import type { Cell } from '@alive/hex';
import { Container, Sprite } from 'pixi.js';
import { Built } from './built.ts';
import { USUAL_LOOK } from './hard-land.ts';
import { centre } from './map-units.ts';
import { Builders } from './builders.ts';
import type { MapHome } from './sample-map.ts';
import type { Climate } from './season-colours.ts';
import type { Layout } from './settlement-layout.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';
import type { SpriteName } from './sprites/catalogue.ts';
import { inClimate } from './sprites/seasonal.ts';

/** From mockup 0.2: any camp of a band that is not its first. Measured from its middle. */
const THINGS: readonly [name: SpriteName, x: number, y: number, size: number][] = [
  ['tent', 4, -20, 0.9],
  ['tent', -24, -8, 0.9],
  ['tent', 30, -6, 0.9],
  ['basket', 24, 14, 0.9],
];
const GLOW = 0.8;
const BUILDER = 0.7;

/** Tents around a fire, and what was built around them. Its people are in `home-life.ts`. */
export class SmallCamp {
  readonly root = new Container({ sortableChildren: true });
  #built: Built;
  #builders: Builders;
  #glow: Sprite;
  #flame: Sprite;
  /** So that no two fires flicker together. */
  #phase: number;

  constructor(id: number, cell: Cell, atlas: Atlas, climate?: Climate, look = USUAL_LOOK) {
    this.#phase = id;
    const { x, y } = centre(cell);
    this.#built = new Built(
      () => this.root,
      atlas,
      climate,
      (name, at) => look(name, { x: x + at.x, y: y + at.y }),
    );
    this.#builders = new Builders(this.root, atlas, { size: BUILDER, first: id });
    this.root.position.set(x, y);
    const add = (name: SpriteName, left: number, top: number, size = 1, depth = top): Sprite => {
      const texture = atlas.textures[inClimate(name, climate)];
      const sprite = new Sprite({ texture, x: left, y: top, zIndex: depth });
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

  /** Where its people walk. */
  get crowd(): Container {
    return this.root;
  }

  /** The buildings that are not drawn to the end yet. */
  get rising(): ReadonlySet<number> {
    return this.#built.rising;
  }

  /** Takes in what stands there and what goes up. Whatever stood there already stays. */
  build(layout: Layout, { underway = [], empty }: Pick<MapHome, 'underway' | 'empty'> = {}): void {
    this.#built.show(layout, underway, empty);
    this.#builders.know(layout.middles);
  }

  /** Its fields dry out or drown, and come back. */
  redress(): void {
    this.#built.redress();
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
