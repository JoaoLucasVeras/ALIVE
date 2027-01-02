// The ground itself: dust, cracks and a shrunken river, or water over the banks and the soil it leaves.
import type { Point } from '../../../../game/packages/hex/src/index.ts';
import { neighbours } from '../../../../game/packages/hex/src/index.ts';
import { AlphaFilter, Container, Graphics, Sprite } from 'pixi.js';
import { luckOf } from '../../../../game/apps/client/src/render/dress.ts';
import { centre, corners, HEX_WIDTH, RADIUS } from '../../../../game/apps/client/src/render/map-units.ts';
import type { RiverLine } from '../../../../game/apps/client/src/render/rivers.ts';
import { riverLines } from '../../../../game/apps/client/src/render/rivers.ts';
import type { MapHome, SampleMap, SampleRegion } from '../../../../game/apps/client/src/render/sample-map.ts';
import { cellKey } from '../../../../game/apps/client/src/render/sample-map.ts';
import { patchShape } from '../../../../game/apps/client/src/render/patches.ts';
import { regionsAround } from '../../../../game/apps/client/src/render/changes.ts';
import type { Circle } from '../../../../game/apps/client/src/render/settlement-layout.ts';
import { layoutOf } from '../../../../game/apps/client/src/render/settlement-layout.ts';
import type { Atlas } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import { ATLAS_SCALE } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import type { ThemeName } from '../../../../game/apps/client/src/theme.ts';
import { THEMES } from '../../../../game/apps/client/src/theme.ts';
import { mix } from '../../../../game/apps/client/src/render/season-colours.ts';
import { COLOURS } from './looks.ts';

const ROUND = { cap: 'round', join: 'round' } as const;
interface Sample extends Point { width: number; along: number; line: number; /** How far the water can reach here. */ reach: number }

/** The river as it is drawn, as many points close together. */
function samplesOf({ points, width }: RiverLine, line: number): Omit<Sample, 'reach'>[] {
  const all: Point[] = points.slice(0, 1); let from = points[0]!;
  points.forEach((to, i) => { const bend = points[i - 1]; if (!bend) return; const end = { x: (bend.x + to.x) / 2, y: (bend.y + to.y) / 2 }; for (let k = 1; k <= 8; k++) { const u = k / 8, [a, b, c] = [(1 - u) ** 2, 2 * u * (1 - u), u * u]; all.push({ x: a * from.x + b * bend.x + c * end.x, y: a * from.y + b * bend.y + c * end.y }); } from = end; });
  all.push(points.at(-1)!); let along = 0; return all.map((p, i) => { const old = all[i - 1]; if (old) along += Math.hypot(p.x - old.x, p.y - old.y); return { ...p, width, along, line }; });
}
/** A soft line of luck, so that the shore bends gently. */
const wave = (at: number, n: number): number => { const i = Math.floor(at), t = at - i, e = t * t * (3 - 2 * t); return luckOf(i, n, 7) * (1 - e) + luckOf(i + 1, n, 7) * e; };

export class HardLand {
  readonly under = new Container();
  readonly over = new Container();
  readonly drifting = new Container();
  readonly dryIn: ReadonlySet<SampleRegion>;
  readonly wetIn: ReadonlySet<SampleRegion>;
  #dust = new Graphics(); #cracks = { near: new Graphics(), far: new Graphics() }; #bed = new Graphics(); #water = new Graphics(); #silt = new Graphics(); #faint = new AlphaFilter({ alpha: 1, resolution: 'inherit', antialias: 'inherit' });
  #samples: Sample[]; #map: SampleMap; #ripples: { sprite: Sprite; line: Sample[]; start: number; side: number }[] = [];
  #level = 0; #soil = 0; #fringe: Point[][] = [];

  constructor(map: SampleMap, home: MapHome, atlas: Atlas) {
    this.#map = map; const middle = centre(home.cell), away = ({ cell }: SampleRegion) => { const c = centre(cell); return Math.hypot(c.x - middle.x, c.y - middle.y) / HEX_WIDTH; }, land = map.regions.filter(({ terrain }) => terrain && terrain !== 'water');
    this.dryIn = new Set(land.filter((r) => away(r) < 1.9 + 1.3 * luckOf(r.cell.col, r.cell.row, 9) || away(r) < 1.1));
    this.wetIn = new Set(land.filter((r) => (r.rivers ?? []).length > 0 && away(r) < 2.3));
    // The ground a camp stands on stays dry: water goes around tents, huts and their fire.
    const dry: Circle[] = [[0, 6, 24], [-34, -14, 14], [2, -31, 15], [36, -12, 14], ...layoutOf(home, map).buildings.map(({ x, y, size }): Circle => [x, y + 2, 17 * size])].map(([x, y, r]) => [x + middle.x, y + middle.y, r + 3]);
    const all = riverLines(map).flatMap((line, i) => samplesOf(line, i)).map((p) => ({ ...p, by: [...this.wetIn].some(({ cell }) => { const c = centre(cell); return Math.hypot(c.x - p.x, c.y - p.y) < RADIUS * 1.12; }) }));
    this.#samples = all.flatMap(({ by, ...p }) => {
      if (!by) return []; const far = Math.hypot(p.x - middle.x, p.y - middle.y) / HEX_WIDTH, ends = Math.min(1, Math.max(0, (2.75 - far) / 0.8)), wanted = (27 + 34 * wave(p.along / 52, p.line)) * Math.sqrt(ends), free = Math.min(...dry.map(([x, y, r]) => Math.hypot(p.x - x, p.y - y) - r));
      return [{ ...p, reach: Math.min(wanted, Math.max(ends * 12, free)) }];
    });
    this.#silt.filters = [this.#faint]; this.under.addChild(this.#silt, this.#dust, this.#cracks.near, this.#cracks.far); this.over.addChild(this.#bed, this.#water, this.drifting);
    const lines = [...new Set(this.#samples.map(({ line }) => line))].map((line) => this.#samples.filter((p) => p.line === line && p.reach > 14));
    lines.forEach((line, n) => { for (let i = 0; i < line.length / 3; i++) { const sprite = this.drifting.addChild(new Sprite(atlas.textures.wave)); this.#ripples.push({ sprite, line, start: luckOf(i, n, 3), side: luckOf(i, n, 4) * 2 - 1 }); } });
    // At its border the dry land grows a little into the land around it, as all ground does in the game.
    for (const region of this.dryIn) { let last = -2; regionsAround(map, region.cell).forEach((other, edge) => { if (!other?.terrain || other.terrain === 'water' || this.dryIn.has(other) || edge - last < 2 || luckOf(region.cell.col * 7 + edge, region.cell.row, 12) > 0.8) return; last = edge; this.#fringe.push(patchShape(other.cell, 0.07 + 0.11 * luckOf(edge, region.cell.col, region.cell.row), (edge + 3) % 6, ((edge + 3) % 6) / 6)); }); }
    this.#dig();
  }
  /** Cracks follow the borders of a loose net of cells over the whole map, so they run on from region to region. */
  #dig(): void {
    const net = (draw: Graphics, gap: number, width: number, share: number): void => {
      const rivers = this.#samples; const at = (c: number, r: number): Point => ({ x: (c + (r & 1) * 0.5 + (luckOf(c, r, gap) - 0.5) * 0.7) * gap, y: (r + (luckOf(c, r, gap + 1) - 0.5) * 0.7) * gap * 0.82 }), mid = (...p: Point[]): Point => ({ x: p.reduce((n, { x }) => n + x, 0) / p.length, y: p.reduce((n, { y }) => n + y, 0) / p.length });
      for (const region of this.dryIn) {
        const { terrain, cell } = region; if (terrain === 'mountain') continue; const { x, y } = centre(cell), rows = gap * 0.82;
        for (let r = Math.floor((y - 60) / rows); r <= (y + 60) / rows; r++) for (let c = Math.floor((x - 60) / gap) - 1; c <= (x + 60) / gap; c++) {
          const odd = r & 1, a = at(c, r), right = at(c + 1, r), low = at(c + odd, r + 1), lowLeft = at(c + odd - 1, r + 1), high = at(c + odd, r - 1), here = mid(a, right, low);
          const inside = ({ x: px, y: py }: Point): boolean => neighbours(cell).every((_, e) => (px - x) * Math.cos((e * Math.PI) / 3) + (py - y) * Math.sin((e * Math.PI) / 3) <= HEX_WIDTH / 2); if (!inside(here)) continue;
          for (const [k, to] of [mid(a, right, high), mid(a, low, lowLeft), mid(right, low, at(c + odd + 1, r + 1))].entries()) {
            if (luckOf(c * 3 + k, r, gap + 2) > share * (terrain === 'forest' ? 0.55 : 1)) continue; if (rivers.some((p) => Math.hypot(p.x - here.x, p.y - here.y) < 13 || Math.hypot(p.x - to.x, p.y - to.y) < 13)) continue;
            // Cracks break off before they meet, and bend a little.
            const end = luckOf(c, r * 3 + k, gap + 3) > 0.45 ? 1 : 0.6, bend = (luckOf(c + k, r, gap + 4) - 0.5) * gap * 0.3; draw.moveTo(here.x, here.y).lineTo((here.x + to.x) / 2 + bend, (here.y + to.y) / 2 - bend).lineTo(here.x + (to.x - here.x) * end, here.y + (to.y - here.y) * end);
          }
        }
      }
      draw.stroke({ color: '#ffffff', width, ...ROUND });
    };
    net(this.#cracks.near, 19, 0.9, 0.56); net(this.#cracks.far, 38, 2.2, 0.7);
  }
  paint(name: ThemeName, dry: number, level: number, soil: number, isFar: boolean): void {
    const c = COLOURS[name], t = THEMES[name]; this.#level = level; this.#soil = soil;
    this.#dust.clear(); if (dry > 0) { for (const { cell } of this.dryIn) this.#dust.poly(corners(cell)); for (const shape of this.#fringe) this.#dust.poly(shape); this.#dust.fill({ color: c.dust, alpha: 0.72 * dry }); }
    for (const draw of Object.values(this.#cracks)) { draw.tint = c.crack; draw.alpha = Math.max(0, dry - 0.25) / 0.75 * 0.62; } this.#cracks.near.visible = !isFar; this.#cracks.far.visible = isFar;
    // A thin stream is left in a wide, pale bed.
    this.#bed.clear(); if (dry > 0) { const inDry = (p: Point): boolean => [...this.dryIn].some(({ cell }) => { const m = centre(cell); return Math.hypot(m.x - p.x, m.y - p.y) < RADIUS * 0.98; }); this.#trace(this.#bed, inDry, (w) => w + 1.5, c.bed); this.#trace(this.#bed, inDry, (w) => w * (1 - 0.68 * dry), t.water); }
    const g = this.#water.clear(), blobs = (more: number, color: string, alpha = 1): void => { for (const p of this.#samples) { const r = p.reach * level + more; if (p.reach * level > p.width / 2) g.circle(p.x, p.y, r); } g.fill({ color, alpha }); };
    // The soil it leaves lies under the river, and the ground shows through it.
    this.#silt.clear(); this.#silt.visible = soil > 0; if (soil > 0) { for (const p of this.#samples) if (p.reach > p.width / 2) this.#silt.circle(p.x, p.y, p.reach); this.#silt.fill(c.silt); this.#faint.alpha = 0.52 * soil; }
    else if (level > 0) { blobs(4.5, c.shore); blobs(0, c.flood); this.#trace(g, () => true, (w) => w * (1 + 0.5 * level), mix(c.flood, t.water, 0.55 + 0.45 * (1 - level))); }
  }
  #trace(draw: Graphics, where: (p: Point) => boolean, width: (usual: number) => number, color: string): void {
    let old: Sample | undefined; for (const p of this.#samples) { if (!where(p)) { old = undefined; continue; } if (old?.line === p.line && p.along - old.along < 30) draw.moveTo(old.x, old.y).lineTo(p.x, p.y).stroke({ color, width: width(p.width), ...ROUND }); old = p; }
  }
  isUnder(x: number, y: number): boolean { const level = this.#soil > 0 ? 1 : this.#level; return level > 0 && this.#samples.some((p) => p.reach * level > p.width / 2 + 2 && Math.hypot(p.x - x, p.y - y) < p.reach * level - 1); }
  isDryLand(x: number, y: number): boolean { return [...this.dryIn].some(({ cell }) => { const m = centre(cell); return Math.hypot(m.x - x, m.y - y) < RADIUS * 0.96; }); }
  animate(time: number, near: boolean): void {
    for (const { sprite, line, start, side } of this.#ripples) {
      const way = (time * 0.018 + start) % 1, p = line[Math.floor(way * line.length)]!, next = line[Math.min(line.length - 1, Math.floor(way * line.length) + 1)]!, part = (way * line.length) % 1, r = p.reach * this.#level; sprite.visible = near && this.#soil === 0 && r > 12; if (!sprite.visible) continue;
      const turn = Math.atan2(next.y - p.y, next.x - p.x), off = side * (r - 9); sprite.position.set(p.x + (next.x - p.x) * part - Math.sin(turn) * off - 5, p.y + (next.y - p.y) * part + Math.cos(turn) * off); sprite.scale.set(1 / ATLAS_SCALE); sprite.alpha = Math.min(1, way * 8, (1 - way) * 8);
    }
  }
}
