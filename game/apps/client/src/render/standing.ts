import { cellToId } from '@alive/hex';
import { Container, Mesh, MeshGeometry, Sprite } from 'pixi.js';
import type { Camera, ZoomLevel } from './camera.ts';
import {
  looksSame,
  regionsAround,
  regionsToRedraw,
  regionsWithOtherHomes,
  regionsWithOtherRoads,
} from './changes.ts';
import type { Decoration } from './decoration.ts';
import { decorate } from './decoration.ts';
import type { Look } from './hard-land.ts';
import { USUAL_LOOK } from './hard-land.ts';
import { centre } from './map-units.ts';
import type { Placed } from './dress.ts';
import { treesLeft } from './nature.ts';
import type { Piece, RedrawsInPieces } from './pieces.ts';
import { cutIntoPieces, isOnScreen, refill } from './pieces.ts';
import { riverLines } from './rivers.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';
import { PIECE } from './terrain.ts';

/** How far a drawing may stick out of its piece. Mountains seen from far away are the largest. */
const STICKS_OUT = 60;

interface Wave {
  sprite: Sprite;
  y: number;
  start: number;
}

interface StandingPiece {
  piece: Piece<SampleRegion>;
  root: Container;
  /** What was drawn so far, for each zoom level. Made when it is first on the screen. */
  drawn: Partial<Record<ZoomLevel, Container>>;
  waves: Wave[];
  /** Something on it changed since it was drawn. The old drawing shows until the new one is there. */
  stale: boolean;
}

/**
 * What stands on the land: trees, hills, mountains, reeds, fields, grass and waves. A large world
 * has a hundred thousand of them. So each piece of the map is one drawing in the graphics card's
 * memory for each zoom level, made when it is first seen and again only when its land changes.
 */
export class Standing implements RedrawsInPieces {
  readonly root = new Container();
  #map: SampleMap;
  #atlas: Atlas;
  #decoration: Decoration;
  /** What was worked out so far, by region id. To work it out takes far longer than to draw it. */
  #placed = { near: new Map<number, Placed[]>(), far: new Map<number, Placed[]>() };
  #pieces: StandingPiece[];
  #level: ZoomLevel = 'Regional';
  #look: Look;

  /** `look` says how something looks that grows in land that is dry or flooded. */
  constructor(map: SampleMap, atlas: Atlas, look = USUAL_LOOK) {
    this.#look = look;
    this.#map = map;
    this.#atlas = atlas;
    this.#decoration = decorate(map);
    this.#pieces = cutIntoPieces(map.regions, PIECE).map((piece) => ({
      piece,
      root: this.root.addChild(new Container()),
      drawn: {},
      waves: [],
      stale: false,
    }));
  }

  /**
   * Takes a map with more land, other ground or other homes, as trees make room for a home. Only the
   * pieces that differ are drawn again, and in them only what changed is worked out again.
   */
  update(map: SampleMap): void {
    const before = this.#map;
    const { regions, homes, roadLinks } = before;
    if (map.regions === regions && map.homes === homes && map.roadLinks === roadLinks) return;
    const redraw = new Set(regionsToRedraw(before, map, standsSame));
    for (const region of regionsWithOtherHomes(before, map)) redraw.add(region);
    for (const region of regionsWithOtherRoads(before, map)) redraw.add(region);
    this.#map = map;
    for (const { piece } of this.#pieces) refill(piece, map);
    if (redraw.size === 0) return;
    this.#decoration = decorate(map);
    const forget = new Set([...redraw].map(({ cell }) => cellToId(map.size, cell)));
    // Everything keeps clear of rivers, so it may stand elsewhere where one was found to go on.
    if (riverLines(map) !== riverLines(before)) {
      map.regions.forEach((region, id) => {
        const near = [region, ...regionsAround(map, region.cell)];
        if (near.some((each) => (each?.rivers ?? []).length > 0)) forget.add(id);
      });
    }
    for (const id of forget) for (const placed of Object.values(this.#placed)) placed.delete(id);
    for (const here of this.#pieces) {
      if (here.piece.regions.some((region) => redraw.has(region))) here.stale = true;
    }
  }

  /** Draws the land of these regions again, where plants dried, drowned or came back. */
  redress(regions: ReadonlySet<SampleRegion>): void {
    if (regions.size === 0) return;
    const ids = new Set([...regions].map(({ cell }) => cellToId(this.#map.size, cell)));
    for (const here of this.#pieces) {
      if (here.piece.regions.some(({ cell }) => ids.has(cellToId(this.#map.size, cell))))
        here.stale = true;
    }
  }

  /** What stands on a region seen from near. */
  near(region: SampleRegion): readonly Placed[] {
    return this.#placedOn(region, 'near');
  }

  redrawNext(): boolean {
    const stale = this.#pieces.filter((piece) => piece.stale);
    const next = stale.find(({ root }) => root.visible);
    // Those that nobody sees are drawn when they come on the screen.
    for (const here of next ? [next] : stale) {
      for (const old of Object.values(here.drawn)) destroy(old);
      here.drawn = {};
      here.waves = [];
      here.stale = false;
    }
    if (next) this.#show(next);
    return next !== undefined;
  }

  showLevel(level: ZoomLevel): void {
    this.#level = level;
  }

  /** Shows the pieces that the camera can see. */
  follow(camera: Camera): void {
    for (const here of this.#pieces) {
      here.root.visible = isOnScreen(here.piece, camera, STICKS_OUT);
      if (here.root.visible) this.#show(here);
    }
  }

  #show(here: StandingPiece): void {
    here.drawn[this.#level] ??= here.root.addChild(this.#draw(here));
    for (const [level, drawn] of Object.entries(here.drawn)) drawn.visible = level === this.#level;
  }

  /** Moves the waves. They are seen only from close by. */
  animate(time: number): void {
    if (this.#level !== 'Close') return;
    for (const { root, waves } of this.#pieces) {
      if (!root.visible) continue;
      for (const { sprite, y, start } of waves) sprite.y = y + Math.sin(time * 1.5 + start) * 2;
    }
  }

  #draw(here: StandingPiece): Container {
    const all = new Container();
    const look = this.#look;
    const { regions } = here.piece;
    if (this.#level === 'Strategic') {
      const far = regions.flatMap((region) => this.#placedOn(region, 'far'));
      all.addChild(drawTogether(backToFront(far), this.#atlas, look));
      return all;
    }
    const close = this.#level === 'Close';
    if (close) {
      here.waves = regions.flatMap((region) => makeWaves(region, this.#atlas));
      for (const { sprite } of here.waves) all.addChild(sprite);
    }
    const placed = regions.flatMap((region) => this.#placedOn(region, 'near'));
    const seen = close ? placed : placed.filter((each) => !each.close);
    all.addChild(drawTogether(backToFront(seen), this.#atlas, look));
    return all;
  }

  #placedOn(region: SampleRegion, view: 'near' | 'far'): Placed[] {
    const id = cellToId(this.#map.size, region.cell);
    let placed = this.#placed[view].get(id);
    if (!placed) this.#placed[view].set(id, (placed = this.#decoration[view](region)));
    return placed;
  }
}

/** Whether the same things stand on two regions. */
function standsSame(a: SampleRegion, b: SampleRegion | undefined): boolean {
  return a === b || (looksSame(a, b) && !!b && treesLeft(a) === treesLeft(b));
}

/** Three waves on every region of water, as in the mockup. */
function makeWaves({ cell, terrain }: SampleRegion, atlas: Atlas): Wave[] {
  if (terrain !== 'water') return [];
  const { x, y } = centre(cell);
  return [0, 1, 2].map((i) => {
    const at = { x: x - 20 + i * 16, y: y - 14 + i * 12 };
    const sprite = new Sprite({ texture: atlas.textures.wave, ...at });
    sprite.scale.set(1 / ATLAS_SCALE);
    return { sprite, y: at.y, start: i + cell.col };
  });
}

/** What lies flat comes first, and then whatever stands farther back. */
const backToFront = (placed: readonly Placed[]): Placed[] =>
  [...placed].sort((a, b) => Number(!a.flat) - Number(!b.flat) || a.y - b.y);

/** Many sprites as one shape with the atlas on it. Later ones lie on top. */
function drawTogether(placed: readonly Placed[], atlas: Atlas, look: Look): Container {
  if (placed.length === 0) return new Container();
  const positions = new Float32Array(placed.length * 8);
  const uvs = new Float32Array(placed.length * 8);
  const indices = new Uint32Array(placed.length * 6);
  placed.forEach(({ name, x, y, size, turn = 0 }, i) => {
    const { frame, defaultAnchor, uvs: on } = atlas.textures[look(name, { x, y })];
    const scale = size / ATLAS_SCALE;
    const left = -(defaultAnchor?.x ?? 0) * frame.width * scale;
    const top = -(defaultAnchor?.y ?? 0) * frame.height * scale;
    const [right, bottom] = [left + frame.width * scale, top + frame.height * scale];
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    [left, top, right, top, right, bottom, left, bottom].forEach((value, k, box) => {
      if (k % 2) return;
      const down = box[k + 1] ?? 0;
      positions[i * 8 + k] = x + value * cos - down * sin;
      positions[i * 8 + k + 1] = y + value * sin + down * cos;
    });
    uvs.set([on.x0, on.y0, on.x1, on.y1, on.x2, on.y2, on.x3, on.y3], i * 8);
    indices.set(
      [0, 1, 2, 0, 2, 3].map((corner) => i * 4 + corner),
      i * 6,
    );
  });
  const geometry = new MeshGeometry({ positions, uvs, indices });
  geometry.batchMode = 'no-batch';
  return new Mesh({ geometry, texture: atlas.whole });
}

function destroy(drawn: Container): void {
  for (const child of drawn.children) if (child instanceof Mesh) (child as Mesh).geometry.destroy();
  drawn.destroy({ children: true });
}
