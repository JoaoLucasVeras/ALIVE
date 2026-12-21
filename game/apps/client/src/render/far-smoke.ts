import type { Cell } from '@alive/hex';
import { Container, Sprite } from 'pixi.js';
import type { Camera } from './camera.ts';
import { centre } from './map-units.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';

const PUFFS = 16;

/** Smoke rising out of the fog from someone else's camp. It keeps its size on screen. */
export class FarSmoke {
  readonly root = new Container();
  #cell: Cell;

  constructor(cell: Cell, atlas: Atlas) {
    this.#cell = cell;
    for (let i = 0; i < PUFFS; i++) this.root.addChild(new Sprite(atlas.textures.haze));
  }

  follow(camera: Camera): void {
    const { x, y } = centre(this.#cell);
    const at = camera.toScreen(x, y);
    this.root.position.set(at.x, at.y - 10 * camera.zoom);
  }

  animate(time: number): void {
    this.root.children.forEach((puff, i) => {
      const age = (i / PUFFS + time * 0.05) % 1;
      puff.position.set(Math.sin(age * 6 + time * 0.4) * 12 * age + age * 34, -age * 130);
      puff.scale.set((9 + age * 30) / 10 / ATLAS_SCALE);
      puff.alpha = 0.55 * 0.9 * Math.min(1, age * 8) * (1 - age);
    });
  }
}
