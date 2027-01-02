import type { Point } from '@alive/hex';
import { HEX_HALF_WIDTH } from '@alive/hex';
import { Container, Graphics, Sprite } from 'pixi.js';
import type { Theme } from '../theme.ts';
import type { Bounds, Camera, ZoomLevel } from './camera.ts';
import type { WayOfLife } from './camp-life.ts';
import { Carriers } from './carriers.ts';
import type { CampView, HutProgress } from './camp-view.ts';
import type { Walker } from './decoration.ts';
import { decorate, TOWN_SCALE } from './decoration.ts';
import { FarSmoke } from './far-smoke.ts';
import { PlaceFloors } from './place-floors.ts';
import { HomeLabels } from './home-labels.ts';
import { HomesView } from './homes-view.ts';
import { MapLabels, TIN_ORIGIN, tinMark } from './labels.ts';
import { centre, HEX_UNITS } from './map-units.ts';
import { GroundPalette } from './ground-palette.ts';
import { Fog } from './fog.ts';
import type { Look } from './hard-land.ts';
import { HardLand } from './hard-land.ts';
import { keepRivers } from './rivers.ts';
import { Overgrown } from './overgrown.ts';
import { Outline } from './outline.ts';
import { drawContested } from './overlay.ts';
import { RoadsView } from './roads-view.ts';
import type { SampleMap } from './sample-map.ts';
import type { SeasonMoment } from './season.ts';
import { ALWAYS_SUMMER, nextSeason, sameMoment, seasonAt } from './season.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';
import type { SpriteName } from './sprites/catalogue.ts';
import { personAt } from './sprites/people.ts';
import { ScoutsView } from './scouts-view.ts';
import { Standing } from './standing.ts';
import { Terrain } from './terrain.ts';
import { Territory } from './territory.ts';

/** Carts going back and forth: which road, how fast, and where they start. */
const CARTS = [
  { road: 0, speed: 0.15, start: 0.2 },
  { road: 1, speed: 0.12, start: 0.6 },
];
const PUFFS = 3;
/** How long drawing what changed may take in one picture. A picture lasts 16. */
const REDRAW_MS = 4;
/** The same for the ways of those who carry goods, and for drawing the next season. */
const WAYS_MS = 3;
const SEASON_MS = 1;

/**
 * The map on screen, drawn as in the mockup. From back to front: land, roads, what stands on it, the
 * colours of the peoples, homes with their people and smoke, borders, fog, what is picked, names.
 */
export class MapView {
  readonly root = new Container();
  #map: SampleMap;
  #world = new Container({ isRenderGroup: true });
  #land: Terrain;
  #territory: Territory;
  #contested = { near: new Graphics(), far: new Graphics() };
  #fog: Fog;
  #outline: Outline;
  #theme: Theme;
  #standing: Standing;
  #tinLayer = new Container();
  /** Homes, people and carts, sorted so that people and carts pass behind and in front. */
  #streets = new Container({ sortableChildren: true });
  #life = new Container();
  #homes: Sprite[] = [];
  #closeOnly: Sprite[] = [];
  #walkers: { sprite: Sprite; walk: Walker }[] = [];
  #smoke: { sprite: Sprite; x: number; y: number; start: number }[] = [];
  #carts: { sprite: Sprite; road: Point[]; speed: number; start: number }[] = [];
  #tin = new Sprite();
  #camps: HomesView;
  #roads: RoadsView;
  #floors: PlaceFloors;
  #overgrown: Overgrown;
  #carriers: Carriers;
  #scouts: ScoutsView;
  #palette: GroundPalette;
  #hard: HardLand;
  #season = ALWAYS_SUMMER;
  #smokeFar: FarSmoke | undefined;
  #atlas: Atlas;
  #labels: MapLabels;
  #homeLabels: HomeLabels;
  #names = new Container();
  #seconds = 0;
  /** Whether something changed that is not drawn yet, and whether it came since the last picture. */
  #busy = false;
  #news = false;

  constructor(map: SampleMap, atlas: Atlas, theme: Theme, sharpness: number) {
    this.#map = map;
    this.#atlas = atlas;
    this.#labels = new MapLabels(map);
    this.#homeLabels = new HomeLabels(map, theme, sharpness);
    this.#names.addChild(this.#labels.root, this.#homeLabels.root);
    this.#palette = new GroundPalette(theme);
    this.#hard = new HardLand(map, atlas, theme);
    const look: Look = (name, at) => this.#hard.look(name, at);
    this.#standing = new Standing(map, atlas, look);
    this.#camps = new HomesView(map, atlas, (region) => this.#standing.near(region), look);
    this.#roads = new RoadsView(map, atlas, theme, this.#palette);
    this.#floors = new PlaceFloors(map, this.#palette);
    this.#overgrown = new Overgrown(map, atlas);
    this.#carriers = new Carriers(map, atlas);
    this.#scouts = new ScoutsView(map, atlas);
    this.#fog = new Fog(map, theme);
    this.#outline = new Outline(map.size, theme);
    this.#theme = theme;
    this.#land = new Terrain(map, theme, this.#palette, this.#hard);
    this.#territory = new Territory(map, theme);
    const { houses, walkers } = decorate(map);
    this.#world.addChild(
      this.#land.root,
      this.#floors.root,
      this.#roads.ground,
      this.#overgrown.root,
      this.#standing.root,
      this.#roads.people,
      this.#carriers.root,
      this.#scouts.root,
      ...(map.bands ? [] : [this.#territory.tints]),
      this.#tinLayer,
      this.#streets,
      this.#life,
      this.#camps.root,
      this.#contested.near,
      this.#contested.far,
      this.#territory.lines,
      this.#fog.root,
      this.#outline.root,
    );
    this.root.addChild(this.#world, this.#names);

    const add = (parent: Container, name: SpriteName, at: Point, size = 1, turn = 0): Sprite => {
      // The atlas is drawn larger than life, so sprites stay sharp up close.
      const sprite = new Sprite({
        texture: atlas.textures[name],
        x: at.x,
        y: at.y,
        rotation: turn,
      });
      sprite.scale.set(size / ATLAS_SCALE);
      return parent.addChild(sprite);
    };

    for (const { name, x, y, size } of houses) {
      const sprite = add(this.#streets, name, { x, y }, size);
      sprite.zIndex = y + 10 * size;
      this.#homes.push(sprite);
    }
    if (map.tin) {
      const { x, y } = centre(map.tin);
      this.#tin.position.set(x + 18, y - 14);
      this.#tin.anchor.copyFrom(TIN_ORIGIN);
      this.#tinLayer.addChild(this.#tin);
    }
    if (map.smoke) {
      this.#smokeFar = new FarSmoke(map.smoke, atlas);
      this.root.addChild(this.#smokeFar.root);
    }

    for (const walk of walkers) {
      const sprite = add(this.#streets, personAt(walk.look, undefined), walk.from, TOWN_SCALE);
      this.#closeOnly.push(sprite);
      this.#walkers.push({ sprite, walk });
    }
    for (const { cell, tier } of map.settlements) {
      if (tier === 'Camp') continue;
      const { x, y } = centre(cell);
      for (let i = 0; i < PUFFS; i++) {
        const sprite = add(this.#life, 'haze', { x, y });
        this.#smoke.push({ sprite, x: x + 6, y: y - 18, start: i / PUFFS });
      }
    }
    for (const { road, speed, start } of CARTS) {
      const points = (map.roads[road] ?? []).map(centre);
      if (points.length < 2) continue;
      const sprite = add(this.#streets, 'cart', { x: 0, y: 0 }, TOWN_SCALE);
      this.#carts.push({ sprite, road: points, speed, start });
    }
    this.paint(theme, sharpness);
    this.animate(0);
  }

  /** The middle of the screen can reach the centre of the outermost regions, and no further. */
  get bounds(): Bounds {
    const last = centre({ col: this.#map.size.cols - 1, row: this.#map.size.rows - 1 });
    return { left: 0, top: 0, right: last.x + HEX_HALF_WIDTH / HEX_UNITS, bottom: last.y };
  }

  /** Draws the land, borders and names in a theme's colours. Sprites follow the atlas. */
  paint(theme: Theme, sharpness: number): void {
    if (theme !== this.#theme) {
      this.#palette.paint(theme, this.#season);
      this.#land.paint(theme);
      this.#hard.paint(theme);
    }
    this.#theme = theme;
    this.#territory.paint(theme);
    drawContested(this.#contested.near.clear(), this.#map, theme, false);
    drawContested(this.#contested.far.clear(), this.#map, theme, true);
    this.#roads.paint(theme);
    this.#fog.paint(theme);
    this.#outline.paint(theme);
    this.#labels.paint(theme, sharpness);
    this.#homeLabels.paint(theme, sharpness);
    const old = this.#tin.texture;
    this.#tin.texture = tinMark(theme);
    if (old.source.resource) old.destroy(true);
  }

  /**
   * Shows what is different on a newer map: land that was discovered, changed or has another owner,
   * and homes that appeared, grew or went. Whatever did not change is not drawn again.
   */
  update(map: SampleMap): void {
    const sameLand = map.regions === this.#map.regions;
    this.#hard.update(map);
    this.#map = map = this.#withWater(map);
    // Trees make room for a new home, so this one also looks at those.
    this.#standing.update(map);
    if (!sameLand) {
      this.#land.update(map);
      this.#territory.update(map);
      this.#fog.update(map);
    }
    this.#roads.update(map);
    this.#floors.update(map);
    this.#overgrown.update(map);
    this.#camps.update(map);
    this.#carriers.update(map);
    this.#scouts.update(map);
    this.#homeLabels.update(map);
    this.#dressPlants();
    this.#busy = this.#news = true;
  }

  /** Whether a part of the map that changed still has to be drawn. */
  get busy(): boolean {
    return this.#busy;
  }

  /**
   * Draws what changed for a few milliseconds and goes on in the next picture, so that a large
   * discovery does not hold up the game. The fog comes last: it lifts from land that is ready.
   */
  #redraw(): void {
    if (!this.#busy) return;
    if (this.#news) {
      // Taking in the news was work enough for this picture.
      this.#news = false;
      return;
    }
    const until = performance.now() + REDRAW_MS;
    for (const layer of [this.#land, this.#standing, this.#fog]) {
      while (layer.redrawNext()) if (performance.now() >= until) return;
    }
    this.#busy = false;
  }

  /** Colours land and everything on it for this many days since the game began, whole or not. */
  showDay(days: number): void {
    const moment = seasonAt(days);
    this.showSeason(moment);
    this.#hard.showDay(days);
    this.#scouts.showDay(days);
    this.#dressPlants();
    if (moment.along < 1) return;
    // The next season is drawn ahead of time, a little in each picture.
    const until = performance.now() + SEASON_MS;
    this.#atlas.prepareSeason(nextSeason(moment), () => performance.now() < until);
  }

  /** Plants that dried, drowned or came back are drawn anew, and people keep out of the water. */
  #dressPlants(): void {
    const changed = this.#hard.takeChanged();
    if (changed.size === 0) return;
    this.#standing.redress(changed);
    this.#camps.redress();
    const map = this.#withWater(this.#map);
    if (map !== this.#map) this.#camps.update((this.#map = map));
    this.#busy = true;
  }

  /** The map with where the water of a flood stands now. */
  #withWater(map: SampleMap): SampleMap {
    const { flooded } = this.#hard;
    if (flooded === map.flooded) return map;
    const next = { ...map };
    delete next.flooded;
    if (flooded) next.flooded = flooded;
    keepRivers(map, next);
    return next;
  }

  showSeason(moment: SeasonMoment): void {
    if (sameMoment(moment, this.#season)) return;
    this.#season = moment;
    this.#palette.paint(this.#theme, moment);
    this.#atlas.showSeason(moment);
    this.#camps.showSeason(moment);
  }

  /** People look for their way once the land is drawn, a few in each picture. */
  #findWays(): void {
    const until = performance.now() + WAYS_MS;
    const goOn = (): boolean => performance.now() < until;
    if (!this.#scouts.prepare(goOn) || !this.#camps.prepare(goOn)) return;
    this.#carriers.prepare(this.#seconds, goOn);
  }

  /** Draws a line around the regions the player picked, and around the one under the mouse. */
  showPicked(picked: readonly number[], pointed: number | undefined): void {
    this.#outline.show(picked, pointed);
  }

  /** The camp acts out how its people live. */
  showLife(way: WayOfLife): void {
    this.#camps.showLife(way);
  }

  /** People in the camp go on from where they were in the opening. */
  continueFrom(camp: CampView): void {
    this.#camps.continueFrom(camp);
  }

  /** For the opening: how strongly the names are written, from 0 to 1. */
  showNames(strength: number): void {
    this.#names.alpha = strength;
  }

  showHuts(progress: HutProgress): void {
    this.#camps.showHuts(progress);
  }

  showLevel(level: ZoomLevel): void {
    const far = level === 'Strategic';
    const close = level === 'Close';
    this.#contested.near.visible = !far;
    this.#contested.far.visible = far;
    this.#standing.showLevel(level);
    this.#hard.showFar(far);
    this.#tinLayer.visible = !far;
    for (const sprite of this.#homes) sprite.visible = !far;
    this.#life.visible = close;
    for (const sprite of this.#closeOnly) sprite.visible = close;
  }

  follow(camera: Camera): void {
    this.#world.scale.set(camera.zoom);
    const { x, y } = camera.toScreen(0, 0);
    this.#world.position.set(x, y);
    this.#land.follow(camera);
    this.#territory.follow(camera);
    this.#fog.follow(camera);
    this.#outline.follow(camera.zoom);
    this.#standing.follow(camera);
    this.#roads.follow(camera);
    this.#camps.follow(camera);
    this.#floors.root.alpha = this.#overgrown.root.alpha = this.#camps.root.alpha;
    this.#carriers.follow(camera);
    this.#scouts.follow(camera);
    this.#labels.follow(camera);
    this.#homeLabels.follow(camera);
    this.#redraw();
    if (!this.#busy) this.#findWays();
    this.#smokeFar?.follow(camera);
  }

  /** Goes on from this time, in seconds, so that nothing jumps when another drawing took over. */
  startAt(seconds: number): void {
    this.#seconds = seconds;
  }

  /** For somebody who wants no movement: buildings are shown as far as they really are. */
  keepUp(): void {
    this.#camps.keepUp();
    this.#roads.keepUp();
    this.#floors.keepUp();
    this.#overgrown.keepUp();
    this.#carriers.animate(0, 0, true);
    this.#scouts.animate(0, 0, true);
  }

  /** Moves people, carts, smoke and waves on. */
  animate(seconds: number): void {
    const time = (this.#seconds += seconds);
    this.#camps.animate(time, seconds);
    this.#roads.animate(time, seconds);
    this.#floors.animate(seconds);
    this.#overgrown.animate(seconds);
    this.#carriers.animate(time, seconds);
    this.#scouts.animate(time, seconds);
    this.#smokeFar?.animate(time);
    for (const { sprite, road, speed, start } of this.#carts) {
      const along = (time * speed + start) % 2;
      const at = pointOn(road, along < 1 ? along : 2 - along);
      // The shafts point the way it goes.
      const ahead = pointOn(road, along < 1 ? along + 0.01 : 2 - along - 0.01);
      sprite.scale.x = Math.abs(sprite.scale.y) * (ahead.x < at.x ? -1 : 1);
      sprite.position.set(at.x, at.y);
      sprite.zIndex = at.y + 5 * TOWN_SCALE;
    }
    if (!this.#life.visible) return;
    this.#standing.animate(time);
    this.#hard.animate(time);
    for (const { sprite, walk } of this.#walkers) {
      const { from, to, speed, start } = walk;
      const along = (Math.sin(time * speed + start) + 1) / 2;
      const pace = Math.abs(Math.cos(time * speed + start)) * speed;
      // Near the ends of the walk people stand still for a moment.
      const phase = seconds > 0 && pace > 0.04 ? time * 5 + start : undefined;
      sprite.texture = this.#atlas.textures[personAt(walk.look, phase)];
      sprite.position.set(from.x + (to.x - from.x) * along, from.y + (to.y - from.y) * along);
      sprite.zIndex = sprite.y + 5 * TOWN_SCALE;
    }
    for (const { sprite, x, y, start } of this.#smoke) {
      const age = (time * 0.4 + start) % 1;
      sprite.position.set(x + age * 6, y - age * 22);
      sprite.scale.set((3 + age * 7) / 10 / ATLAS_SCALE);
      sprite.alpha = 0.5 * (1 - age);
    }
  }
}

function pointOn(line: Point[], along: number): Point {
  const place = Math.min(line.length - 1 - 1e-6, Math.max(0, along * (line.length - 1)));
  const i = Math.floor(place);
  const from = line[i] ?? { x: 0, y: 0 };
  const to = line[i + 1] ?? from;
  return { x: from.x + (to.x - from.x) * (place - i), y: from.y + (to.y - from.y) * (place - i) };
}
