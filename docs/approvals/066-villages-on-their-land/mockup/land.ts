// What grows in a region where nobody lives: weeds and flowers, and in the second look young trees too.
import { Container, Sprite } from 'pixi.js';
import { luckOf } from '../../../../game/apps/client/src/render/dress.ts';
import { centre } from '../../../../game/apps/client/src/render/map-units.ts';
import { measureLines, measureRivers } from '../../../../game/apps/client/src/render/near-rivers.ts';
import { landOf } from '../../../../game/apps/client/src/render/place-floors.ts';
import { coursesOf } from '../../../../game/apps/client/src/render/road-course.ts';
import { riverLines } from '../../../../game/apps/client/src/render/rivers.ts';
import type { MapHome, SampleMap } from '../../../../game/apps/client/src/render/sample-map.ts';
import { layoutOf } from '../../../../game/apps/client/src/render/settlement-layout.ts';
import type { Atlas } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import { ATLAS_SCALE } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import type { SpriteName } from '../../../../game/apps/client/src/render/sprites/catalogue.ts';

const MANY = 110, FAR = 50, GROWS = 6;
interface Plant { sprite: Sprite; start: number; size: number; young: boolean }

export class Overgrown {
  readonly root = new Container();
  #plants: Plant[] = []; #grown = 0; #wanted = 0;
  constructor(home: MapHome, map: SampleMap, atlas: Atlas) {
    const fire = centre(home.cell), { buildings, fields } = layoutOf(home, map), toRiver = measureRivers(riverLines(map)), toRoad = measureLines(coursesOf(map).map(({ points }) => points)), kept: { x: number; y: number; r: number }[] = [...buildings.map(({ x, y, size }) => ({ x: x + fire.x, y: y + fire.y + 2, r: 17 * size + 1 })), ...fields.map(({ x, y }) => ({ x: x + fire.x, y: y + fire.y, r: 13 }))];
    for (const cell of landOf(home).slice(1)) {
      const middle = centre(cell);
      for (let i = 0; i < MANY; i++) {
        const away = Math.sqrt(luckOf(i, cell.col, 71)) * FAR, angle = luckOf(i, cell.row, 72) * 6.283, x = middle.x + Math.cos(angle) * away, y = middle.y + Math.sin(angle) * away * 0.96, young = i % 9 === 0, room = young ? 6 : 3.5;
        if (toRiver({ x, y }) < 9 || toRoad({ x, y }) < 2.5 || kept.some((each) => Math.hypot(x - each.x, (y - each.y) * 1.2) < each.r * 0.72 + room)) continue;
        kept.push({ x, y, r: 6 + room * 0.5 });
        const name = (young ? 'leafyA' : i % 4 === 1 ? 'flowers' : 'weeds') as SpriteName, sprite = new Sprite({ texture: atlas.textures[name], x, y });
        this.#plants.push({ sprite, start: luckOf(i, 1, 73) * 0.6, size: young ? 0.42 : 0.62 + luckOf(i, 2, 74) * 0.24, young }); this.root.addChild(sprite);
      }
    }
    this.#plants.sort((a, b) => a.sprite.y - b.sprite.y).forEach(({ sprite }) => this.root.addChild(sprite)); this.show(false, 1); this.animate(99);
  }
  show(empty: boolean, look: 1 | 2): void { this.#wanted = empty ? 1 : 0; for (const { sprite, young } of this.#plants) sprite.visible = look === 2 || !young; }
  animate(seconds: number): void {
    this.#grown += Math.sign(this.#wanted - this.#grown) * Math.min(Math.abs(this.#wanted - this.#grown), seconds / GROWS); this.root.visible = this.#grown > 0;
    for (const { sprite, start, size } of this.#plants) sprite.scale.set((Math.min(1, Math.max(0, (this.#grown - start) / 0.4)) * size) / ATLAS_SCALE);
  }
}
