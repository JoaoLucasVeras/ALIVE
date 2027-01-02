import type { Point } from '@alive/hex';
import { cellToId } from '@alive/hex';
import { Container, Sprite } from 'pixi.js';
import { sameData } from '../session/same-data.ts';
import { luckOf } from './dress.ts';
import { centre } from './map-units.ts';
import { measureLines, measureRivers } from './near-rivers.ts';
import { landOf } from './place-floors.ts';
import { coursesOf } from './road-course.ts';
import { riverLines } from './rivers.ts';
import type { MapHome, SampleMap } from './sample-map.ts';
import { groundOf, layoutOf } from './settlement-layout.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';
import { inClimate } from './sprites/seasonal.ts';

/** From the approved mockup: how many spots are tried in a region, and how far from its middle. */
const MANY = 110;
const FAR = 50;
/** Seconds until everything has grown, or is trodden down again. Each plant takes a part of that. */
const GROWS = 6;
const ONE_GROWS = 0.4;
const ROOM = { usual: 3.5, wide: 6 };
const FROM_RIVER = 9;
const FROM_ROAD = 2.5;

export interface Plant extends Point {
  name: 'weeds' | 'flowers';
  size: number;
  /** When it begins to grow, from 0 to 1. */
  start: number;
}

/** What grows in a region of a place once nobody lives there: between its houses, fields and roads. */
export function plantsIn(home: MapHome, region: number, map: SampleMap): Plant[] {
  const cell = landOf(home)[region];
  if (!cell) return [];
  const fire = centre(home.cell);
  const middle = centre(cell);
  const { buildings, fields } = layoutOf(home, map);
  const toRiver = measureRivers(riverLines(map));
  const toRoad = measureLines(coursesOf(map).map(({ points }) => points));
  const ground = groundOf(map);
  const kept = [
    ...buildings.map(({ x, y, size }) => ({
      ...{ x: x + fire.x, y: y + fire.y + 2 },
      room: 17 * size + 1,
    })),
    ...fields.map(({ x, y }) => ({ x: x + fire.x, y: y + fire.y, room: 13 })),
  ];
  const plants: Plant[] = [];
  for (let i = 0; i < MANY; i++) {
    const away = Math.sqrt(luckOf(i, cell.col, 71)) * FAR;
    const angle = luckOf(i, cell.row, 72) * 6.283;
    const at = {
      x: middle.x + Math.cos(angle) * away,
      y: middle.y + Math.sin(angle) * away * 0.96,
    };
    // Young trees stood on these in the look that was not chosen. They stay open.
    const isOpen = i % 9 === 0;
    const room = isOpen ? ROOM.wide : ROOM.usual;
    if (toRiver(at) < FROM_RIVER || toRoad(at) < FROM_ROAD) continue;
    if (['water', 'mountain', undefined].includes(ground(at))) continue;
    const isTaken = kept.some(
      (each) => Math.hypot(at.x - each.x, (at.y - each.y) * 1.2) < each.room * 0.72 + room,
    );
    if (isTaken) continue;
    kept.push({ ...at, room: 6 + room * 0.5 });
    if (isOpen) continue;
    plants.push({
      ...at,
      name: i % 4 === 1 ? 'flowers' : 'weeds',
      start: luckOf(i, 1, 73) * 0.6,
      size: 0.62 + luckOf(i, 2, 74) * 0.24,
    });
  }
  return plants.sort((a, b) => a.y - b.y);
}

interface Patch {
  layer: Container;
  plants: readonly Plant[];
  /** From 0 to 1. */
  grown: number;
  empty: boolean;
}

/** Weeds and flowers in the regions of places where nobody lives. */
export class Overgrown {
  readonly root = new Container();
  #atlas: Atlas;
  #map: SampleMap | undefined;
  /** By the id of the region. */
  #patches = new Map<number, Patch>();

  constructor(map: SampleMap, atlas: Atlas) {
    this.#atlas = atlas;
    this.update(map);
    this.keepUp();
  }

  update(map: SampleMap): void {
    const before = this.#map;
    this.#map = map;
    if (map.homes === before?.homes && map.roadLinks === before.roadLinks) return;
    for (const patch of this.#patches.values()) patch.empty = false;
    for (const home of map.homes) {
      const land = landOf(home);
      for (let i = land.length - (home.empty ?? 0); i < land.length; i++) {
        const cell = land[i];
        if (cell && i > 0) this.#grow(cellToId(map.size, cell), plantsIn(home, i, map));
      }
    }
  }

  /** Plants only change when something is built between them. */
  #grow(id: number, plants: readonly Plant[]): void {
    const { climate } = this.#map?.regions[id] ?? {};
    const old = this.#patches.get(id);
    if (old) old.empty = true;
    if (old && sameData(old.plants, plants)) return;
    old?.layer.destroy({ children: true });
    const layer = this.root.addChild(new Container());
    for (const { name, x, y } of plants) {
      const texture = this.#atlas.textures[inClimate(name, climate)];
      layer.addChild(new Sprite({ texture, x, y }));
    }
    const patch = { layer, plants, grown: old?.grown ?? 0, empty: true };
    this.#patches.set(id, patch);
    resize(patch);
  }

  animate(seconds: number): void {
    for (const [id, patch] of this.#patches) {
      const wanted = patch.empty ? 1 : 0;
      if (patch.grown === wanted) continue;
      const step = Math.min(Math.abs(wanted - patch.grown), seconds / GROWS);
      patch.grown += Math.sign(wanted - patch.grown) * step;
      if (patch.grown > 0) resize(patch);
      else {
        patch.layer.destroy({ children: true });
        this.#patches.delete(id);
      }
    }
  }

  /** Everything as it will be, at once. */
  keepUp(): void {
    this.animate(GROWS);
  }
}

function resize({ layer, plants, grown }: Patch): void {
  plants.forEach(({ start, size }, i) => {
    const share = Math.min(1, Math.max(0, (grown - start) / ONE_GROWS));
    layer.children[i]?.scale.set((share * size) / ATLAS_SCALE);
  });
}
