import type { Cell, Point } from '@alive/hex';
import { HEX_HALF_WIDTH } from '@alive/hex';
import { Container, Graphics, Sprite } from 'pixi.js';
import type { Theme } from '../theme.ts';
import type { Bounds, Camera, ZoomLevel } from './camera.ts';
import type { HutProgress } from './camp-view.ts';
import { CampView } from './camp-view.ts';
import type { Walker } from './decoration.ts';
import { decorate, TOWN_SCALE } from './decoration.ts';
import { FarSmoke } from './far-smoke.ts';
import { MapLabels, TIN_ORIGIN, tinMark } from './labels.ts';
import { centre, corners, HEX_UNITS, RADIUS } from './map-units.ts';
import { Fog } from './fog.ts';
import { drawOverlay } from './overlay.ts';
import type { SampleMap, Terrain } from './sample-map.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';
import type { SpriteName } from './sprites/catalogue.ts';
import { personAt } from './sprites/people.ts';

/** Carts going back and forth: which road, how fast, and where they start. */
const CARTS = [
  { road: 0, speed: 0.15, start: 0.2 },
  { road: 1, speed: 0.12, start: 0.6 },
];
const PUFFS = 3;

/**
 * The map on screen, drawn as in the mockup. From back to front: land, what stands on it,
 * homes with people and carts, smoke, borders and fog, names.
 */
export class MapView {
  readonly root = new Container();
  #map: SampleMap;
  #world = new Container({ isRenderGroup: true });
  #land = { near: new Graphics(), far: new Graphics() };
  #overlay = { near: new Graphics(), far: new Graphics() };
  #fog: Fog;
  #standing = new Container();
  /** Homes, people and carts, sorted so that people and carts pass behind and in front. */
  #streets = new Container({ sortableChildren: true });
  #life = new Container();
  #homes: Sprite[] = [];
  #closeOnly: Sprite[] = [];
  #waves: { sprite: Sprite; y: number; start: number }[] = [];
  #walkers: { sprite: Sprite; walk: Walker }[] = [];
  #smoke: { sprite: Sprite; x: number; y: number; start: number }[] = [];
  #carts: { sprite: Sprite; road: Point[]; speed: number; start: number }[] = [];
  #tin = new Sprite();
  #camp: CampView | undefined;
  #smokeFar: FarSmoke | undefined;
  #atlas: Atlas;
  #labels: MapLabels;
  #seconds = 0;

  constructor(map: SampleMap, atlas: Atlas, theme: Theme, sharpness: number) {
    this.#map = map;
    this.#atlas = atlas;
    this.#labels = new MapLabels(map);
    this.#fog = new Fog(map);
    const campLayer = new Container();
    this.#world.addChild(
      this.#land.near,
      this.#land.far,
      this.#standing,
      this.#streets,
      this.#life,
      campLayer,
      this.#overlay.near,
      this.#overlay.far,
      this.#fog.root,
    );
    this.root.addChild(this.#world, this.#labels.root);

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

    for (const { cell, terrain } of map.regions) {
      if (terrain !== 'water') continue;
      const { x, y } = centre(cell);
      for (let i = 0; i < 3; i++) {
        const at = { x: x - 20 + i * 16, y: y - 14 + i * 12 };
        const sprite = add(this.#standing, 'wave', at);
        this.#closeOnly.push(sprite);
        this.#waves.push({ sprite, y: at.y, start: i + cell.col });
      }
    }
    const { placed, houses, walkers } = decorate(map);
    for (const { name, x, y, size, turn, close } of placed) {
      const sprite = add(this.#standing, name, { x, y }, size, turn);
      if (close) this.#closeOnly.push(sprite);
    }
    for (const { name, x, y, size } of houses) {
      const sprite = add(this.#streets, name, { x, y }, size);
      sprite.zIndex = y + 10 * size;
      this.#homes.push(sprite);
    }
    if (map.tin) {
      const { x, y } = centre(map.tin);
      this.#tin.position.set(x + 18, y - 14);
      this.#tin.anchor.copyFrom(TIN_ORIGIN);
      this.#standing.addChild(this.#tin);
    }
    if (map.camp) {
      this.#camp = new CampView(map.camp.cell, atlas);
      campLayer.addChild(this.#camp.root);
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
    drawLand(this.#land.near.clear(), this.#map, theme, false);
    drawLand(this.#land.far.clear(), this.#map, theme, true);
    drawOverlay(this.#overlay.near.clear(), this.#map, theme, false);
    drawOverlay(this.#overlay.far.clear(), this.#map, theme, true);
    this.#fog.paint(theme);
    this.#labels.paint(theme, sharpness);
    const old = this.#tin.texture;
    this.#tin.texture = tinMark(theme);
    if (old.source.resource) old.destroy(true);
  }

  showHuts(progress: HutProgress): void {
    this.#camp?.showHuts(progress);
  }

  showLevel(level: ZoomLevel): void {
    const far = level === 'Strategic';
    const close = level === 'Close';
    for (const layer of [this.#land, this.#overlay]) {
      layer.near.visible = !far;
      layer.far.visible = far;
    }
    this.#standing.visible = !far;
    for (const sprite of this.#homes) sprite.visible = !far;
    this.#life.visible = close;
    for (const sprite of this.#closeOnly) sprite.visible = close;
  }

  follow(camera: Camera): void {
    this.#world.scale.set(camera.zoom);
    const { x, y } = camera.toScreen(0, 0);
    this.#world.position.set(x, y);
    this.#fog.follow(camera);
    this.#labels.follow(camera);
    this.#smokeFar?.follow(camera);
  }

  /** Moves people, carts, smoke and waves on. */
  animate(seconds: number): void {
    const time = (this.#seconds += seconds);
    this.#camp?.animate(time, seconds);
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
    for (const { sprite, y, start } of this.#waves) {
      sprite.y = y + Math.sin(time * 1.5 + start) * 2;
    }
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

function groundColour(cell: Cell, terrain: Terrain, theme: Theme): string {
  if (terrain === 'plains') return (cell.col + cell.row) % 3 ? theme.plains : theme.plains2;
  return theme[terrain];
}

function drawLand(land: Graphics, map: SampleMap, theme: Theme, far: boolean): void {
  for (const region of map.regions) {
    if (!region.terrain) continue;
    // Slightly too large, so no gaps show between hexes.
    const colour = groundColour(region.cell, region.terrain, theme);
    land.poly(corners(region.cell, RADIUS + 0.6)).fill(colour);
  }
  const round = { cap: 'round', join: 'round' } as const;
  if (map.river.length > 0) {
    traceRiver(land, map.river);
    land.stroke({ color: theme.water, width: 12, ...round });
  }
  if (!far && map.river.length > 0) {
    traceRiver(land, map.river);
    land.stroke({ color: theme.water2, width: 3, ...round });
  }
  for (const road of map.roads) {
    road.map(centre).forEach(({ x, y }, i) => (i ? land.lineTo(x, y) : land.moveTo(x, y)));
    land.stroke({ color: theme.road, width: far ? 3 : 5, ...round });
  }
}

function traceRiver(land: Graphics, river: Cell[]): void {
  const points = river.map(centre);
  // One bend is moved a little, as in the mockup, to pass beside the town.
  const bend = points[4];
  if (bend) points[4] = { x: bend.x - 18, y: bend.y + 10 };
  points.forEach(({ x, y }, i) => {
    const before = points[i - 1];
    if (!before) land.moveTo(x, y);
    else land.quadraticCurveTo(before.x, before.y, (before.x + x) / 2, (before.y + y) / 2);
  });
  const end = points.at(-1);
  if (end) land.lineTo(end.x, end.y);
}
