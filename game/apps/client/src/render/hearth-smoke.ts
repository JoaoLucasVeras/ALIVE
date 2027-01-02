import { Container, Sprite } from 'pixi.js';
import type { SeasonMoment } from './season.ts';
import { between } from './season.ts';
import type { PlaceGround } from './place-ground.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';

/** How many homes have their fire going: in spring, summer, autumn and winter. */
const LIT = [0.7, 0.45, 0.75, 1] as const;
/** Workshops with a fire. They smoke while somebody works there. */
const FIRES: Readonly<Record<string, { recipe: string; tint?: string; aside: number }>> = {
  smokehouse: { recipe: 'smoked_food', aside: 0 },
  charcoal_kiln: { recipe: 'charcoal', tint: '#b9b4ae', aside: 1 },
};
/** Above everything in the place. */
const ON_TOP = 1e6;

interface Puff {
  sprite: Sprite;
  /** The building in the list of its place. */
  of: number;
  x: number;
  y: number;
  start: number;
  strong: number;
  /** A home smokes when this is below the share of the season. */
  from: number;
  recipe?: string;
}

/** The smoke over the homes and workshops of one place. How it rises is from mockup 0.2. */
export class HearthSmoke {
  readonly root = new Container({ zIndex: ON_TOP });
  #puffs: Puff[] = [];
  #atlas: Atlas;

  constructor(here: PlaceGround, atlas: Atlas) {
    this.#atlas = atlas;
    this.move(here);
  }

  /** Takes in what stands there. */
  move({ home, layout }: PlaceGround): void {
    for (const { sprite } of this.#puffs) sprite.destroy();
    this.#puffs = [];
    let n = 0;
    const livedIn = layout.middles.length - (home.empty ?? 0);
    for (const { of, on, x, y, size } of layout.buildings) {
      const building = home.buildings[of] ?? '';
      const fire = FIRES[building];
      if (building !== 'house' && !fire) continue;
      n++;
      if (!fire && on >= livedIn) continue;
      const many = fire ? 5 : 3;
      for (let i = 0; i < many; i++) {
        const sprite = this.root.addChild(new Sprite(this.#atlas.textures.haze));
        sprite.visible = false;
        if (fire?.tint) sprite.tint = fire.tint;
        this.#puffs.push({
          ...{ sprite, of, start: i / many + n * 0.37, strong: fire ? 1.25 : 0.72 },
          ...{ x: x + (fire?.aside ?? 0), y: y - (fire ? 15 : 24) * size },
          from: fire ? 0 : (n * 0.618) % 1,
          ...(fire && { recipe: fire.recipe }),
        });
      }
    }
  }

  /** Shows the smoke at a time, where a building is up and has its fire lit. */
  show(
    time: number,
    season: SeasonMoment,
    recipes: ReadonlySet<string>,
    rising: ReadonlySet<number>,
  ): void {
    const lit = between(LIT, season);
    for (const { sprite, of, x, y, start, strong, from, recipe } of this.#puffs) {
      sprite.visible = !rising.has(of) && (recipe ? recipes.has(recipe) : from < lit);
      if (!sprite.visible) continue;
      const age = (time * 0.3 + start) % 1;
      sprite.position.set(x + age * 7 * strong, y - age * 24 * strong);
      sprite.scale.set(((2.4 + age * 6.5) * strong) / 10 / ATLAS_SCALE);
      sprite.alpha = 0.85 * (1 - age);
    }
  }
}
