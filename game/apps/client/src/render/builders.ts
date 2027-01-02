import type { Point } from '@alive/hex';
import type { Container } from 'pixi.js';
import { Sprite } from 'pixi.js';
import type { Work } from './built.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';
import { LOOKS, personAt, VISITOR } from './sprites/people.ts';

/** At most this many buildings of a place have people beside them. Others rise by themselves. */
export const TEAMS = 4;
const WALKING = 34; // map units a second
const FADE = 0.5;
/** Where they come from: in front of the fire, or the middle of another region of their place. */
const IN_FRONT = 18;
/** Builders go home when nothing was done for this long. */
const PATIENCE = 6;

interface Builder {
  look: number;
  sprite: Sprite;
  x: number;
  y: number;
}
interface Team {
  /** The region of the place they are from. They go only to work there, so no one wades a river. */
  on: number;
  home: Point;
  work: Work | undefined;
  /** One builds, and the other one brings logs. */
  builder: Builder;
  carrier: Builder;
  log: Sprite;
}

/**
 * People who build what is going up: two for each building. They walk over, work there, and go on to
 * the next one or home. They are part of the picture; who really builds is decided by the simulation.
 */
export class Builders {
  #crowd: Container;
  #atlas: Atlas;
  #size: number;
  #look: number;
  #teams: Team[] = [];
  #middles: readonly Point[] = [];

  /** `first` chooses who they are, so that not every place has the same people. */
  constructor(crowd: Container, atlas: Atlas, { size, first }: { size: number; first: number }) {
    this.#crowd = crowd;
    this.#atlas = atlas;
    this.#size = size;
    this.#look = first;
  }

  /** Takes in the middles of the regions that the place covers. */
  know(middles: readonly Point[]): void {
    this.#middles = middles;
  }

  animate(open: readonly Work[], time: number, seconds: number): void {
    const wanted = open.filter((work) => work.waited < PATIENCE);
    for (const team of this.#teams) {
      if (team.work && !wanted.includes(team.work)) team.work = undefined;
    }
    for (const work of wanted) {
      if (this.#teams.some((team) => team.work === work)) continue;
      const on = work.parts[0]?.on ?? 0;
      const idle = this.#teams.filter((team) => !team.work);
      const free =
        idle.find((team) => team.on === on) ??
        (this.#teams.length < TEAMS ? this.#newTeam(on) : undefined);
      if (free) free.work = work;
      // Those from another region go home first, and then somebody from here comes.
      else if (idle.length === 0) work.begun = true;
    }
    this.#teams = this.#teams.filter((team) => {
      if (team.work) this.#build(team, team.work, time, seconds);
      else if (this.#goHome(team, time, seconds)) return false;
      return true;
    });
  }

  /** Nobody is at work any more, at once. */
  leave(): void {
    for (const team of this.#teams) remove(team);
    this.#teams = [];
  }

  #build({ builder, carrier, log }: Team, work: Work, time: number, seconds: number): void {
    const { parts, shown } = work;
    const part = parts[Math.min(parts.length - 1, Math.floor(shown * parts.length))];
    if (!part) return;
    const { size, flat } = part;
    const wide = flat ? 13 : 20 * size + 3;
    const foot = part.y + (flat ? 2 : 9 * size);
    log.visible = false;
    for (const { sprite } of [builder, carrier]) {
      sprite.alpha = Math.min(1, sprite.alpha + seconds / FADE);
    }
    if (!work.begun) {
      const there = this.#walk(builder, part.x - wide, foot, time, seconds);
      const too = this.#walk(carrier, part.x + wide, foot, time, seconds);
      work.begun = there && too;
      return;
    }
    if (this.#walk(builder, part.x - wide + 1.5, foot, time, seconds)) {
      const beat = Math.asin(Math.abs(Math.sin(time * 6)) * 0.9);
      builder.sprite.texture = this.#atlas.textures[personAt(builder.look, beat)];
    }
    // To the logs and back, with one on the shoulder.
    const fetching = (time * 0.45) % 1 < 0.5;
    const [x, y] = fetching ? [wide + 4, 5] : [wide * 0.45, 3];
    this.#walk(carrier, part.x + x, foot + y, time, seconds);
    log.visible = !fetching && !flat;
    log.position.set(carrier.x - 6.2 * this.#size, carrier.y - 8 * this.#size);
    log.zIndex = carrier.sprite.zIndex + 0.1;
  }

  /** Tells whether both are gone. */
  #goHome(team: Team, time: number, seconds: number): boolean {
    team.log.visible = false;
    const { builder, carrier, home } = team;
    const there = this.#walk(builder, home.x - 5, home.y, time, seconds);
    const too = this.#walk(carrier, home.x + 5, home.y + 2, time, seconds);
    if (!there || !too) return false;
    builder.sprite.alpha = carrier.sprite.alpha = builder.sprite.alpha - seconds / FADE;
    if (builder.sprite.alpha > 0) return false;
    remove(team);
    return true;
  }

  /** Moves somebody towards a place, and tells whether they are there. */
  #walk(person: Builder, x: number, y: number, time: number, seconds: number): boolean {
    const away = Math.hypot(x - person.x, y - person.y);
    const share = Math.min(1, (seconds * WALKING) / (away || 1));
    person.x += (x - person.x) * share;
    person.y += (y - person.y) * share;
    const there = share >= 1 || away < 0.1;
    const phase = there ? undefined : time * 6 + person.look;
    const { sprite, look } = person;
    sprite.texture = this.#atlas.textures[personAt(look, phase)];
    sprite.position.set(person.x, person.y - 5 * this.#size);
    sprite.zIndex = person.y + 2;
    return there;
  }

  #newTeam(on: number): Team {
    const { x, y } = this.#middles[on] ?? { x: 0, y: 0 };
    const home = { x, y: on === 0 ? y + IN_FRONT : y };
    const somebody = (): Builder => {
      const look = this.#look++ % VISITOR;
      // Children do not build.
      if (LOOKS[look]?.small) return somebody();
      const sprite = this.#sprite(personAt(look, undefined), this.#size);
      sprite.alpha = 0;
      return { look, sprite, ...home };
    };
    const team = {
      ...{ on, home, work: undefined },
      builder: somebody(),
      carrier: somebody(),
      log: this.#sprite('log', 0.76 * this.#size),
    };
    this.#teams.push(team);
    return team;
  }

  #sprite(name: keyof Atlas['textures'], size: number): Sprite {
    const sprite = new Sprite({ texture: this.#atlas.textures[name] });
    sprite.scale.set(size / ATLAS_SCALE);
    return this.#crowd.addChild(sprite);
  }
}

function remove({ builder, carrier, log }: Team): void {
  for (const sprite of [builder.sprite, carrier.sprite, log]) sprite.destroy();
}
