import { Container, Sprite, Texture } from 'pixi.js';
import { TIER_NAMES } from '../session/tier-names.ts';
import type { Theme } from '../theme.ts';
import type { Camera } from './camera.ts';
import type { Frame } from './map-text.ts';
import { BODY, drawIn, TITLE, write } from './map-text.ts';
import { centre } from './map-units.ts';
import { peopleColour } from './peoples.ts';
import type { MapHome, SampleMap } from './sample-map.ts';
import { layoutOf } from './settlement-layout.ts';
import { Pen } from './sprites/pen.ts';
import { STAGE_ICONS, TIER_ICONS } from './sprites/settlement-icons.ts';

const NAME: Frame = { width: 340, height: 48, origin: { x: 170, y: 22 } };
const BADGE: Frame = { width: 32, height: 32, origin: { x: 16, y: 16 } };

/** Sizes, places and what is left out from far away are mockup 0.2's, and those of the camp 0.1's. */
const TIER = {
  camp: { rank: 0, badge: 0.62, name: 13, under: 11 },
  village: { rank: 1, badge: 0.7, name: 13.5, under: 11 },
  town: { rank: 2, badge: 0.8, name: 15, under: 12 },
  city: { rank: 3, badge: 0.95, name: 17, under: 12 },
} as const;
const FIRST = { badge: 1.15, name: 15, under: 12 };
const FAR_NAME = 12;
/** Farther out than this, only towns and cities are marked beside the first home. */
const TOWNS_ONLY = 0.36;
/** Nearer than this a mark sits above its place, and not on it. */
const ON_PLACE = 0.33;
const ABOVE = 26;

type Box = readonly [left: number, top: number, right: number, bottom: number];

/** A small picture on the map that is drawn again only when what it shows is different. */
class Tag {
  readonly sprite = new Sprite();
  halfWidth = 0;
  #canvas = document.createElement('canvas');
  #shows = '';

  show(
    what: string,
    frame: Frame,
    sharpness: number,
    draw: (c: CanvasRenderingContext2D) => number,
  ): void {
    this.sprite.visible = true;
    if (what === this.#shows) return;
    this.#shows = what;
    drawIn(this.#canvas, frame, sharpness, (c) => (this.halfWidth = draw(c) / 2));
    const { texture } = this.sprite;
    // The size of a picture changes only with the sharpness of the screen.
    if (texture.source.resource === this.#canvas && texture.source.resolution === sharpness) {
      texture.source.update();
      return;
    }
    this.sprite.texture = Texture.from({ resource: this.#canvas, resolution: sharpness }, true);
    if (texture !== Texture.EMPTY) texture.destroy(true);
  }

  destroy(): void {
    const { texture } = this.sprite;
    this.sprite.destroy();
    if (texture !== Texture.EMPTY) texture.destroy(true);
  }
}

interface HomeTags {
  home: MapHome;
  /** How far down its buildings reach. */
  bottom: number;
  name: Tag;
  badge: Tag;
}

/**
 * The names of settlements with their tier and people, and from far away a mark for each: the stage
 * of the people for the first home, and its tier for any other. Where two names would overlap, the
 * less important place goes without.
 */
export class HomeLabels {
  readonly root = new Container();
  #badges = this.root.addChild(new Container());
  #names = this.root.addChild(new Container());
  #tags = new Map<number, HomeTags>();
  /** The most important first. */
  #order: HomeTags[] = [];
  #theme: Theme;
  #sharpness: number;
  /** Grows with every new look, so that everything is drawn again. */
  #look = 0;

  constructor(map: SampleMap, theme: Theme, sharpness: number) {
    this.#theme = theme;
    this.#sharpness = sharpness;
    this.update(map);
  }

  paint(theme: Theme, sharpness: number): void {
    this.#theme = theme;
    this.#sharpness = sharpness;
    this.#look += 1;
  }

  update(map: SampleMap): void {
    const gone = new Set(this.#tags.keys());
    for (const home of map.homes) {
      const { bottom } = layoutOf(home, map);
      gone.delete(home.id);
      const tags = this.#tags.get(home.id);
      if (tags) Object.assign(tags, { home, bottom });
      else this.#tags.set(home.id, this.#add(home, bottom));
    }
    for (const id of gone) {
      this.#tags.get(id)?.name.destroy();
      this.#tags.get(id)?.badge.destroy();
      this.#tags.delete(id);
    }
    this.#order = [...this.#tags.values()].sort(({ home: a }, { home: b }) => {
      const tiers = TIER[b.tier].rank - TIER[a.tier].rank;
      return Number(b.first) - Number(a.first) || tiers || b.people - a.people || a.id - b.id;
    });
  }

  follow(camera: Camera): void {
    const { zoom, width, height } = camera;
    const far = camera.level === 'Strategic';
    const used: Box[] = [];
    const shown: { tags: HomeTags; x: number; y: number }[] = [];
    for (const tags of this.#order) {
      const { home, name, badge } = tags;
      name.sprite.visible = badge.sprite.visible = false;
      const at = centre(home.cell);
      const { x, y } = camera.toScreen(at.x, at.y);
      if (x < -120 || x > width + 120 || y < -90 || y > height + 90) continue;
      const small = !home.first && TIER[home.tier].rank < TIER.town.rank;
      if (far && small && zoom < TOWNS_ONLY) continue;
      shown.push({ tags, x, y });
      if (!far) continue;
      const middle = y - above(zoom);
      this.#showBadge(tags, x, middle);
      const reach = 12 * badgeSize(home);
      used.push([x - reach, middle - reach, x + reach, middle + reach]);
    }
    for (const { tags, x, y } of shown) {
      if (far) this.#showFarName(tags, x, y, zoom, used);
      else this.#showName(tags, x, y, zoom, used);
    }
  }

  #add(home: MapHome, bottom: number): HomeTags {
    const tags = { home, bottom, name: new Tag(), badge: new Tag() };
    this.#names.addChild(tags.name.sprite);
    this.#badges.addChild(tags.badge.sprite);
    return tags;
  }

  #showBadge({ home, badge }: HomeTags, x: number, y: number): void {
    const colours = { ...this.#theme, accent: peopleColour(this.#theme, home.civ) };
    // The later stages of a people are not in the world yet, so every people is a band.
    const icon = home.first ? STAGE_ICONS.band : TIER_ICONS[home.tier];
    const size = badgeSize(home);
    const what = [this.#look, home.civ, home.first || home.tier].join();
    badge.show(what, BADGE, this.#sharpness, (c) => {
      c.scale(size, size);
      icon.draw(new Pen(c, colours));
      return 0;
    });
    this.#put(badge, BADGE, x, y);
  }

  /** As in mockup 0.2, only cities keep a name beside their mark, and only from farthest away. */
  #showFarName({ home, name }: HomeTags, x: number, y: number, zoom: number, used: Box[]): void {
    if (home.first || home.tier !== 'city' || zoom > ON_PLACE) return;
    const what = [this.#look, 'far', home.name].join();
    name.show(what, NAME, this.#sharpness, (c) =>
      write(c, this.#theme, home.name, 0, `600 ${FAR_NAME}px ${TITLE}`, 4),
    );
    const line = y + 12 * badgeSize(home) + 13;
    if (!claim(used, name.halfWidth, x, line, FAR_NAME, 3)) name.sprite.visible = false;
    this.#put(name, NAME, x, line);
  }

  #showName(
    { home, bottom, name }: HomeTags,
    x: number,
    y: number,
    zoom: number,
    used: Box[],
  ): void {
    const { first, tier } = home;
    const size = first ? Math.max(FIRST.name, TIER[tier].name) : TIER[tier].name;
    const under = first ? FIRST.under : TIER[tier].under;
    const about = describe(home);
    name.show([this.#look, 'near', size, home.name, about].join(), NAME, this.#sharpness, (c) => {
      const width = write(c, this.#theme, home.name, 0, `600 ${size}px ${TITLE}`, 4);
      const [down, strength] = first ? [16, 1] : [15, 0.85];
      write(c, this.#theme, about, down, `500 ${under}px ${BODY}`, 3, strength);
      return width;
    });
    // The first camp has more around it than the others.
    // In a place that grew, it stands under the lowest building, as in mockup 0.2.
    const below = first ? 84 * zoom + 8 : 44 * zoom + 18;
    const line = y + Math.max(below, bottom === 0 ? 0 : (bottom + 2) * zoom + 18);
    // Its name goes when the edge of the screen would cut it off, as in the mockup.
    const whole = !first || x - name.halfWidth >= 10;
    if (!whole || !claim(used, name.halfWidth, x, line, size, 18)) name.sprite.visible = false;
    this.#put(name, NAME, x, line);
  }

  /** Whole screen pixels keep the letters sharp. */
  #put({ sprite }: Tag, { origin }: Frame, x: number, y: number): void {
    const snap = (at: number): number => Math.round(at * this.#sharpness) / this.#sharpness;
    sprite.position.set(snap(x - origin.x), snap(y - origin.y));
  }
}

/** What stands under a name, such as "Village · 128 people · 2 regions". */
export function describe({ tier, people, regions }: MapHome): string {
  const land = regions > 1 ? ` · ${regions} regions` : '';
  return `${TIER_NAMES[tier]} · ${people} ${people === 1 ? 'person' : 'people'}${land}`;
}

const badgeSize = ({ first, tier }: MapHome): number => (first ? FIRST.badge : TIER[tier].badge);
const above = (zoom: number): number => (zoom > ON_PLACE ? ABOVE * zoom : 0);

/** Takes the room for a name. False if something more important is there. */
function claim(
  used: Box[],
  halfWidth: number,
  x: number,
  y: number,
  up: number,
  down: number,
): boolean {
  const [left, top, right, bottom] = [x - halfWidth - 2, y - up, x + halfWidth + 2, y + down];
  if (used.some(([l, t, r, b]) => left < r && right > l && top < b && bottom > t)) return false;
  used.push([left, top, right, bottom]);
  return true;
}
