import { personAt } from '../../../../game/apps/client/src/render/sprites/people.ts';
import { THEMES, type ThemeName } from '../../../../game/apps/client/src/theme.ts';
import { civColours, MORE, picture, put, useTheme } from './art.ts';
import { drawCamp } from './camp.ts';
import { type Cell, CELLS, centre, COLS, corner, NORTH, R, RIVERS, ROWS, S3, type Spot, WEST, WIDE } from './land.ts';
import { CIVS, STAGES, TIERS, type Town } from './peoples.ts';
import { cellPaths, type Country, farLandscape, type Nature, type Scene, sceneAt } from './scene.ts';
import type { Plan, Thing } from './town.ts';

export const LEFT = WEST * WIDE - WIDE / 2;
export const TOP = NORTH * 1.5 * R - R;
export const WORLD_W = (COLS + 0.5) * WIDE;
export const WORLD_H = (ROWS - 1) * 1.5 * R + 2 * R;
const BAKE = 0.36;

export interface Look {
  x: number;
  y: number;
  z: number;
}
export interface Frame {
  stage: number;
  /** The stage before, while the world is changing. */
  before?: number;
  /** How far the change is, from 0 to 1. */
  grown: number;
  cam: Look;
  time: number;
  seconds: number;
  lifted: boolean;
  picked?: number;
}

type View = [left: number, top: number, right: number, bottom: number];
/** A ready-made picture of the still parts of the map, somewhat larger than the screen. */
interface Still {
  canvas: HTMLCanvasElement;
  key: string;
  x: number;
  y: number;
  z: number;
}
/** How much larger than the screen the ready-made pictures are. */
const SPARE = 1.4;

const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
const mix = (a: number, b: number, u: number): number => a + (b - a) * u;
const smooth = (u: number): number => u * u * (3 - 2 * u);
function pop(u: number): number {
  const k = clamp(u) - 1;
  return 1 + 2.2 * k * k * k + 1.2 * k * k;
}

export class Painter {
  readonly canvas: HTMLCanvasElement;
  c: CanvasRenderingContext2D;
  width = 0;
  height = 0;
  #sharp = 1;
  #theme: ThemeName = 'light';
  #bake?: HTMLCanvasElement;
  #stills = new Map<string, Still>();
  #lastZoom = 0;
  #steady = 0;
  #land = new Map<string, Path2D>();
  #coast = new Path2D();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d')!;
    for (const h of CELLS) {
      if (h.t === 'water') continue;
      h.nb.forEach((n, e) => {
        if (n < 0 || CELLS[n]!.t !== 'water') return;
        this.#coast.moveTo(...corner(h.x, h.y, e));
        this.#coast.lineTo(...corner(h.x, h.y, (e + 1) % 6));
      });
    }
  }
  resize(): void {
    this.#sharp = Math.min(2, devicePixelRatio || 1);
    const box = this.canvas.getBoundingClientRect();
    this.width = box.width;
    this.height = box.height;
    this.canvas.width = Math.round(box.width * this.#sharp);
    this.canvas.height = Math.round(box.height * this.#sharp);
  }
  setTheme(name: ThemeName): void {
    this.#theme = name;
    useTheme(name);
    this.#bake = undefined;
    this.#stills.clear();
    this.#land.clear();
  }
  #ink(h: Cell): string {
    const t = THEMES[this.#theme];
    const m = MORE[this.#theme];
    const second = (h.c + h.r) % 3 === 0;
    if (h.t === 'water') return t.water;
    if (h.t === 'forest') return t.forest;
    if (h.t === 'hills') return t.hills;
    if (h.t === 'mountain') return t.mountain;
    if (h.t === 'wetland') return t.wetland;
    if (h.t === 'desert') return second ? m.desert2 : m.desert;
    if (h.t === 'tundra') return second ? m.tundra2 : m.tundra;
    return second ? t.plains2 : t.plains;
  }
  /** The land as a map maker would draw it. */
  #ground(c: CanvasRenderingContext2D, cells: Cell[], whole: boolean): void {
    const groups = new Map<string, number[]>();
    for (const h of cells) {
      const ink = this.#ink(h);
      const list = groups.get(ink);
      if (list) list.push(h.i);
      else groups.set(ink, [h.i]);
    }
    for (const [ink, list] of groups) {
      let path = whole ? this.#land.get(ink) : undefined;
      if (!path) {
        path = cellPaths(list);
        if (whole) this.#land.set(ink, path);
      }
      c.fillStyle = ink;
      c.fill(path);
    }
  }
  #shore(c: CanvasRenderingContext2D, strength: number): void {
    const t = THEMES[this.#theme];
    c.lineCap = 'round';
    c.strokeStyle = t.water2;
    for (const [width, alpha] of [[44, 0.35], [20, 0.55]] as const) {
      c.globalAlpha = alpha * strength;
      c.lineWidth = width;
      c.stroke(this.#coast);
    }
    c.globalAlpha = 1;
  }
  #rivers(c: CanvasRenderingContext2D, detail: boolean, view?: [number, number, number, number]): void {
    const t = THEMES[this.#theme];
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const { points, line, width } of RIVERS) {
      if (view && !line.some(([x, y]) => x > view[0] - 80 && x < view[2] + 80 && y > view[1] - 80 && y < view[3] + 80)) continue;
      c.beginPath();
      points.forEach(([x, y], i) => {
        const p = points[i - 1];
        if (p) c.quadraticCurveTo(p[0], p[1], (p[0] + x) / 2, (p[1] + y) / 2);
        else c.moveTo(x, y);
      });
      c.lineTo(...points[points.length - 1]!);
      c.strokeStyle = t.water;
      c.lineWidth = width;
      c.stroke();
      if (!detail) continue;
      c.strokeStyle = t.water2;
      c.lineWidth = width / 4;
      c.stroke();
    }
  }
  #far(c: CanvasRenderingContext2D, cells: Cell[], zoom: number): void {
    for (const h of cells) for (const g of farLandscape(h.i)) put(c, g.name, g.x, g.y, g.size, zoom);
  }
  /** The whole world's land in one picture, for views from far away and the small map. */
  bake(): HTMLCanvasElement {
    if (this.#bake) return this.#bake;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(WORLD_W * BAKE);
    canvas.height = Math.ceil(WORLD_H * BAKE);
    const c = canvas.getContext('2d')!;
    c.fillStyle = THEMES[this.#theme].water;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.setTransform(BAKE, 0, 0, BAKE, -LEFT * BAKE, -TOP * BAKE);
    const water = CELLS.filter((h) => h.t === 'water');
    this.#ground(c, water, false);
    this.#shore(c, 1);
    this.#ground(c, CELLS.filter((h) => h.t !== 'water'), false);
    this.#rivers(c, false);
    this.#far(c, CELLS, BAKE);
    this.#bake = canvas;
    return canvas;
  }
  toScreen(x: number, y: number, { x: cx, y: cy, z }: Look): Spot {
    return [(x - cx) * z + this.width / 2, (y - cy) * z + this.height / 2];
  }

  /** Draws a ready-made picture, and makes it again only when the view has moved too far. */
  #still(name: string, key: string, cam: Look, paint: (view: View, px: number) => void): void {
    const s = this.#sharp;
    const width = Math.ceil(this.width * SPARE * s);
    const height = Math.ceil(this.height * SPARE * s);
    let still = this.#stills.get(name);
    const covers = (l: Still): boolean => {
      const spareX = (l.canvas.width / s / l.z - this.width / cam.z) / 2;
      const spareY = (l.canvas.height / s / l.z - this.height / cam.z) / 2;
      return Math.abs(l.x - cam.x) <= spareX && Math.abs(l.y - cam.y) <= spareY;
    };
    const ratio = still ? cam.z / still.z : 0;
    const good = still && still.key === key && still.canvas.width === width && still.canvas.height === height && ratio > 0.8 && ratio < 1.25 && covers(still) && (ratio === 1 || this.#steady < 6);
    if (!good) {
      if (!still) {
        still = { canvas: document.createElement('canvas'), key, x: 0, y: 0, z: 1 };
        this.#stills.set(name, still);
      }
      still.canvas.width = width;
      still.canvas.height = height;
      Object.assign(still, { key, x: cam.x, y: cam.y, z: cam.z });
      const main = this.c;
      this.c = still.canvas.getContext('2d')!;
      const px = cam.z * s;
      this.c.setTransform(px, 0, 0, px, width / 2 - cam.x * px, height / 2 - cam.y * px);
      const w = width / 2 / px;
      const h = height / 2 / px;
      paint([cam.x - w, cam.y - h, cam.x + w, cam.y + h], px);
      this.c = main;
    }
    const { canvas, x, y, z } = still!;
    const part = cam.z / z;
    const left = (this.width * s) / 2 + ((x - cam.x) * cam.z * s) - (canvas.width * part) / 2;
    const top = (this.height * s) / 2 + ((y - cam.y) * cam.z * s) - (canvas.height * part) / 2;
    this.c.setTransform(1, 0, 0, 1, 0, 0);
    if (part === 1) this.c.drawImage(canvas, Math.round(left), Math.round(top));
    else this.c.drawImage(canvas, left, top, canvas.width * part, canvas.height * part);
    this.#camera(cam);
  }
  #camera({ x, y, z }: Look): void {
    const s = this.#sharp;
    this.c.setTransform(s * z, 0, 0, s * z, s * (this.width / 2 - x * z), s * (this.height / 2 - y * z));
  }
  /** The regions inside a view that are not hidden. */
  #inside(view: View, f: Frame, scene: Scene): Cell[] {
    const cells: Cell[] = [];
    const from = Math.max(NORTH, Math.floor(view[1] / (1.5 * R)) - 1);
    const to = Math.min(NORTH + ROWS - 1, Math.ceil(view[3] / (1.5 * R)) + 1);
    const a = Math.max(WEST, Math.floor(view[0] / WIDE) - 1);
    const b = Math.min(WEST + COLS - 1, Math.ceil(view[2] / WIDE) + 1);
    for (let r = from; r <= to; r++) {
      for (let k = a; k <= b; k++) {
        const h = CELLS[(r - NORTH) * COLS + k - WEST]!;
        if (f.lifted || scene.world.fog[h.i] !== 2) cells.push(h);
      }
    }
    return cells;
  }
  #plansIn(view: View, f: Frame, scene: Scene): Plan[] {
    return scene.plans.filter(({ box, town }) => box[2] + 70 > view[0] && box[0] - 70 < view[2] && box[3] + 70 > view[1] && box[1] - 70 < view[3] && (f.lifted || scene.world.fog[town.place.cell.i] !== 2));
  }

  draw(f: Frame): void {
    const { c } = this;
    const { cam, time } = f;
    const { x, y, z } = cam;
    const t = THEMES[this.#theme];
    const scene = sceneAt(f.stage);
    const older = f.before === undefined ? undefined : sceneAt(f.before);
    const s = this.#sharp;
    this.#steady = z === this.#lastZoom ? this.#steady + 1 : 0;
    this.#lastZoom = z;
    c.setTransform(s, 0, 0, s, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = f.lifted ? t.water : t.fog;
    c.fillRect(0, 0, this.width, this.height);
    this.#camera(cam);
    const halfW = this.width / 2 / z;
    const halfH = this.height / 2 / z;
    const box: View = [x - halfW, y - halfH, x + halfW, y + halfH];
    const px = z * s;
    const strategic = z < 0.6;
    const close = z > 1.35;
    const grow = older ? smooth(clamp(f.grown * 1.3)) : 1;
    const level = z < 0.33 ? 'world' : strategic ? 'far' : close ? 'close' : 'near';
    const key = `${f.stage} ${f.lifted} ${level}`;

    // The land with its roads, streets, fields and trees.
    if (z < 0.27) c.drawImage(this.bake(), LEFT, TOP, WORLD_W, WORLD_H);
    else {
      this.#still('land', key, cam, (view, sharp) => {
        const cells = level === 'world' ? [] : this.#inside(view, f, scene);
        if (level === 'world') this.c.drawImage(this.bake(), LEFT, TOP, WORLD_W, WORLD_H);
        else {
          this.#ground(this.c, cells, false);
          const shore = clamp((0.75 - z) / 0.15);
          if (shore > 0) {
            this.#shore(this.c, shore);
            this.#ground(this.c, cells.filter((h) => h.t !== 'water'), false);
          }
          this.#rivers(this.c, !strategic, view);
          if (strategic) this.#far(this.c, cells, sharp);
        }
        for (const country of scene.countries) this.#roads(country, z);
        for (const plan of this.#plansIn(view, f, scene)) this.#floor(plan, z);
        if (strategic) return;
        for (const h of cells) {
          if (close && h.t === 'plains') for (const [gx, gy] of scene.tufts(h.i)) put(this.c, 'grass', gx, gy, 1, sharp);
          for (const g of scene.nature(h.i)) put(this.c, g.name, g.x, g.y, g.size, sharp);
        }
      });
    }
    if (close) {
      for (const h of this.#inside(box, f, scene)) {
        if (h.t === 'water') for (let i = 0; i < 3; i++) put(c, 'wave', h.x - 20 + i * 16, h.y - 14 + i * 12 + Math.sin(time * 1.5 + i + h.c) * 2, 1, px);
      }
    }
    this.#tints(scene, older, z, grow);

    // Homes and people. From very far away only the badges are left.
    const homes = clamp((z - 0.27) / 0.07);
    if (homes > 0) {
      c.globalAlpha = homes;
      if (strategic && !older) this.#still('homes', key, cam, (view, sharp) => { for (const plan of this.#plansIn(view, f, scene)) this.#town(plan, undefined, f, sharp, false); });
      else for (const plan of this.#plansIn(box, f, scene)) this.#town(plan, older, f, px, close);
      c.globalAlpha = 1;
      if (z > 0.4) this.#ships(scene, time, px);
    }
    this.#countries(scene, older, z, grow, box);
    if (z > 0.42) {
      for (const country of scene.countries) {
        for (const m of country.marks) {
          if (m.x > box[0] - 40 && m.x < box[2] + 40 && m.y > box[1] - 20 && m.y < box[3] + 50) put(c, m.name, m.x, m.y, m.size * pop(clamp(f.grown * 2 - 0.8)), px);
        }
      }
    }
    if (!f.lifted) this.#fog(scene, older, z, grow);
    if (f.picked !== undefined) {
      const plan = scene.plans.find((p) => p.town.place.id === f.picked);
      if (plan && z > 0.27) {
        c.strokeStyle = t.label;
        c.lineWidth = 2 / z;
        c.setLineDash([6 / z, 4 / z]);
        c.stroke(plan.rim);
        c.setLineDash([]);
      }
    }
    c.setTransform(s, 0, 0, s, 0, 0);
    this.#labels(scene, f);
  }

  #fog(scene: Scene, older: Scene | undefined, z: number, grow: number): void {
    const { c } = this;
    const t = THEMES[this.#theme];
    const one = (from: Scene, alpha: number): void => {
      if (alpha <= 0) return;
      c.fillStyle = t.fog;
      c.globalAlpha = 0.62 * alpha;
      c.fill(from.haze);
      c.globalAlpha = alpha;
      c.fill(from.fog);
      c.strokeStyle = t.fog2;
      c.lineCap = 'round';
      c.lineWidth = z < 0.33 ? 8 : 2;
      c.stroke(z < 0.33 ? from.bigClouds : from.clouds);
      c.globalAlpha = 1;
    };
    one(scene, 1);
    if (older) one(older, 1 - grow);
  }

  /** A country's colour lies on the land, under its towns. */
  #tints(scene: Scene, older: Scene | undefined, z: number, grow: number): void {
    const inks = civColours(this.#theme);
    const { c } = this;
    const tint = z > 0.9 ? 0.1 : z > 0.55 ? mix(0.38, 0.1, (z - 0.55) / 0.35) : mix(0.5, 0.38, clamp((z - 0.2) / 0.35));
    for (const [from, alpha] of [[scene, older ? grow : 1], [older, 1 - grow]] as const) {
      if (!from || alpha <= 0.01) continue;
      for (const { stage, civ, fill } of from.countries) {
        if (stage === 0) continue;
        c.fillStyle = inks[civ]!;
        c.globalAlpha = tint * alpha * (stage === 1 ? 0.75 : 1);
        c.fill(fill);
      }
    }
    c.globalAlpha = 1;
  }

  /** Who holds what. Each stage of a people has its own kind of border. */
  #countries(scene: Scene, older: Scene | undefined, z: number, grow: number, box: View): void {
    const inks = civColours(this.#theme);
    const { c } = this;
    const m = MORE[this.#theme];
    const t = THEMES[this.#theme];
    const seen = (h: Cell): boolean => h.x > box[0] - 60 && h.x < box[2] + 60 && h.y > box[1] - 60 && h.y < box[3] + 60;
    const paint = (from: Scene, alpha: number): void => {
      if (alpha <= 0.01) return;
      for (const country of from.countries) {
        const ink = inks[country.civ]!;
        const { stage } = country;
        if (stage === 0 && (country.civ !== 0 || from.world.stageOf[0] !== 0)) continue;
        if (stage === 0) {
          // The first camp's tint lies over the tents, as in mockup 0.1.
          c.fillStyle = ink;
          c.globalAlpha = 0.1 * alpha;
          c.fill(country.fill);
        }
        c.globalAlpha = alpha;
        c.lineJoin = 'round';
        c.lineCap = 'round';
        const wide = (units: number, least: number): number => Math.max(units, least / z);
        if (stage >= 3) {
          c.strokeStyle = ink;
          c.globalAlpha = 0.3 * alpha;
          c.lineWidth = wide(9, 3);
          c.stroke(country.band);
          c.globalAlpha = alpha;
        }
        c.strokeStyle = ink;
        c.lineWidth = stage === 4 ? wide(5, 2.4) : stage === 3 ? wide(4, 2) : wide(z < 0.6 ? 5 : 3, 1.6);
        if (stage === 1) c.setLineDash([Math.max(13, 5 / z), Math.max(12, 5 / z)]);
        c.stroke(country.edge);
        c.setLineDash([]);
        if (stage === 4) {
          c.strokeStyle = m.gold;
          c.lineWidth = wide(2, 1);
          c.stroke(country.band);
          c.strokeStyle = t.labelHalo;
          c.lineWidth = wide(2.6, 1.3);
          c.setLineDash([Math.max(2, 1 / z), Math.max(9, 4 / z)]);
          c.stroke(country.provinces);
          c.setLineDash([]);
        }
        c.globalAlpha = 1;
      }
      // Land two peoples both claim, as in mockup 0.1.
      for (const i of from.world.contested) if (seen(CELLS[i]!)) this.#stripes(CELLS[i]!, inks[0]!, inks[1]!, alpha * (z < 0.6 ? 0.45 : 0.22));
      // A people that has sworn loyalty keeps its land, under the empire's stripes.
      if (from.world.stageOf[0] === 4) {
        for (const h of CELLS) if (from.world.owner[h.i] === 1 && seen(h)) this.#stripes(h, inks[0]!, undefined, alpha * (z < 0.6 ? 0.6 : 0.24));
      }
      const [first] = [...from.world.contested];
      if (first !== undefined && z > 0.42) {
        const h = CELLS[first]!;
        c.globalAlpha = alpha;
        c.fillStyle = t.labelHalo;
        c.fillRect(h.x - 26, h.y + 26, 52, 8);
        c.fillStyle = inks[0]!;
        c.fillRect(h.x - 25, h.y + 27, 29, 6);
        c.fillStyle = inks[1]!;
        c.fillRect(h.x + 4, h.y + 27, 21, 6);
        c.globalAlpha = 1;
      }
    };
    paint(scene, older ? grow : 1);
    if (older) paint(older, 1 - grow);
  }
  #stripes(h: Cell, odd: string, even: string | undefined, alpha: number): void {
    const { c } = this;
    c.save();
    c.beginPath();
    for (let i = 0; i < 6; i++) c.lineTo(...corner(h.x, h.y, i));
    c.closePath();
    c.clip();
    c.lineWidth = 6;
    c.lineCap = 'butt';
    c.globalAlpha = alpha;
    // Stripes meet from one region to the next.
    const offset = even ? 0 : ((((h.x - h.y) % 28) + 28) % 28);
    for (let k = -R * 2; k < R * 2 + 28; k += even ? 14 : 28) {
      c.strokeStyle = even && (k / 14) % 2 === 0 ? even : odd;
      c.beginPath();
      c.moveTo(h.x + k - offset, h.y - R);
      c.lineTo(h.x + k - offset + R * 2, h.y + R);
      c.stroke();
    }
    c.restore();
    c.globalAlpha = 1;
  }

  #line(line: Spot[]): void {
    const { c } = this;
    c.beginPath();
    line.forEach(([x, y], i) => {
      const p = line[i - 1];
      if (p) c.quadraticCurveTo(p[0], p[1], (p[0] + x) / 2, (p[1] + y) / 2);
      else c.moveTo(x, y);
    });
    c.lineTo(...line[line.length - 1]!);
  }
  #bridge(x: number, y: number, turn: number, wide: number): void {
    const { c } = this;
    const t = THEMES[this.#theme];
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.fillStyle = t.shadow;
    c.fillRect(-12, -wide / 2 + 2, 24, wide + 1);
    c.fillStyle = t.wall;
    c.fillRect(-12, -wide / 2, 24, wide);
    c.strokeStyle = t.roof2;
    c.lineWidth = 0.8;
    for (let k = -9; k < 12; k += 4) {
      c.beginPath();
      c.moveTo(k, -wide / 2);
      c.lineTo(k, wide / 2);
      c.stroke();
    }
    c.lineWidth = 1.8;
    for (const e of [-1, 1]) {
      c.beginPath();
      c.moveTo(-12, (e * wide) / 2);
      c.lineTo(12, (e * wide) / 2);
      c.stroke();
    }
    c.restore();
  }
  #ships(scene: Scene, time: number, px: number): void {
    for (const { roads, civ, stage } of scene.countries) {
      if (!stage) continue;
      roads.forEach((road, k) => {
        for (const line of road.sea) if (line.length > 2) put(this.c, `ship@${civ}`, ...along(line, (time * 0.02 + k * 0.37) % 1), 0.95, px);
      });
    }
  }
  #roads(country: Country, z: number): void {
    if (!country.stage) return;
    const { c } = this;
    const t = THEMES[this.#theme];
    const width = [0, 3, 4, 5.5, 7][country.stage]!;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const road of country.roads) {
      for (const line of road.land) {
        this.#line(line);
        c.strokeStyle = t.road;
        c.lineWidth = Math.max(width, 1.4 / z);
        if (country.stage === 1) c.setLineDash([9, 8]);
        c.stroke();
        c.setLineDash([]);
        if (country.stage === 4 && z > 0.45) {
          c.strokeStyle = t.wall;
          c.lineWidth = 1.6;
          c.stroke();
        }
      }
      if (country.stage > 1 && z > 0.45) for (const b of road.bridges) this.#bridge(b.x, b.y, b.turn, width + 4);
      for (const line of road.sea) {
        this.#line(line);
        c.strokeStyle = t.water2;
        c.lineWidth = Math.max(3, 1.4 / z);
        c.setLineDash([Math.max(8, 4 / z), Math.max(10, 5 / z)]);
        c.stroke();
        c.setLineDash([]);
      }
    }
  }
  #floor(plan: Plan, z: number): void {
    const { c } = this;
    const t = THEMES[this.#theme];
    const { tier } = plan.town;
    c.globalAlpha = [0, 0.32, 0.6, 0.85][tier]!;
    c.fillStyle = t.road;
    if (tier) c.fill(plan.ground);
    c.globalAlpha = 1;
    // The river runs on through the town.
    if (tier > 1) {
      c.save();
      c.clip(plan.ground);
      this.#rivers(c, z > 0.6, plan.box);
      c.restore();
    }
    c.strokeStyle = tier === 3 ? MORE[this.#theme].stone2 : t.road;
    c.lineCap = 'round';
    c.lineWidth = [0, 6, 9, 10][tier]!;
    for (const [a, b] of plan.streets) {
      c.beginPath();
      c.moveTo(...a!);
      c.lineTo(...b!);
      c.stroke();
    }
    for (const [x, y, r] of plan.squares) {
      c.fillStyle = tier === 3 ? MORE[this.#theme].stone2 : t.road;
      c.beginPath();
      c.ellipse(x, y, r, r * 0.72, 0, 0, 6.283);
      c.fill();
    }
    if (z > 0.45) for (const b of plan.bridges) this.#bridge(b.x, b.y, b.turn, 12);
    for (const { x, y, turn } of plan.fields) {
      c.save();
      c.translate(x, y);
      c.rotate(turn);
      put(c, 'field', 0, 0, 0.46, z * this.#sharp);
      c.restore();
    }
    c.globalAlpha = 1;
  }
  #wall([a, b, kind]: NonNullable<Thing['wall']>, rise: number): void {
    const { c } = this;
    const t = THEMES[this.#theme];
    const m = MORE[this.#theme];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const h = (kind === 'stone' ? 11 : 9) * rise;
    const face = (from: number, to: number): void => {
      c.beginPath();
      c.moveTo(a[0], a[1] + 4 - from);
      c.lineTo(b[0], b[1] + 4 - from);
      c.lineTo(b[0], b[1] + 4 - to);
      c.lineTo(a[0], a[1] + 4 - to);
      c.closePath();
      c.fill();
    };
    if (kind === 'stone') {
      c.fillStyle = t.shadow;
      face(-3, 0);
      c.fillStyle = m.stone;
      face(-0.3, h);
      c.fillStyle = m.stone2;
      face(h - 3, h);
      const n = Math.max(1, Math.round(length / 4.4));
      for (let k = 0; k < n; k++) c.fillRect(a[0] + ((b[0] - a[0]) * (k + 0.25)) / n - 1, a[1] + ((b[1] - a[1]) * (k + 0.25)) / n + 4 - h - 2.2, 2.2, 2.6);
      return;
    }
    const n = Math.max(1, Math.round(length / 3.2));
    c.lineCap = 'butt';
    for (const [ink, from, to] of [[t.roof2, 0, h], [t.wall, h - 2, h]] as const) {
      c.strokeStyle = ink;
      c.lineWidth = 2.3;
      c.beginPath();
      for (let k = 0; k < n; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / n;
        const y = a[1] + ((b[1] - a[1]) * k) / n + 4;
        c.moveTo(x, y - from);
        c.lineTo(x, y - to);
      }
      c.stroke();
    }
  }
  #town(plan: Plan, older: Scene | undefined, f: Frame, px: number, close: boolean): void {
    const { c } = this;
    const { town, things } = plan;
    const { cell } = town.place;
    if (f.stage === 0 && town.place.id === 0) {
      drawCamp(c, cell.x, cell.y, px, f.time, f.seconds);
      return;
    }
    const was = older?.seats.get(town.place.id);
    const fresh = older && (!was || was.tier !== town.tier || was.stage !== town.stage || was.span.length !== town.span.length);
    const folk = px > 1.1 ? plan.walks.map((w) => {
      const u = (Math.sin(f.time * w.speed + w.start) + 1) / 2;
      return { name: personAt(w.look, f.seconds > 0 ? f.time * 6 + w.start : undefined), x: mix(w.from[0], w.to[0], u), y: mix(w.from[1], w.to[1], u), size: 0.62 };
    }).sort((a, b) => a.y - b.y) : [];
    let k = 0;
    for (const thing of things) {
      while (folk[k] && folk[k]!.y < thing.y) put(c, folk[k]!.name, folk[k]!.x, folk[k]!.y, 0.62, px), k++;
      const rise = fresh ? pop((f.grown * 1.7 - thing.born * 0.7 - 0.15) / 0.5) : 1;
      if (rise <= 0.02) continue;
      if (thing.wall) this.#wall(thing.wall, rise);
      else if (thing.name === 'flame') {
        const flicker = 1 + Math.sin(f.time * 9) * 0.12;
        put(c, 'fireGlow', thing.x, thing.y, flicker * 0.8, px);
        put(c, 'flame', thing.x, thing.y, thing.size * rise, px, (5 + 8 * flicker) / 13);
      } else put(c, thing.name, thing.x, thing.y, thing.size * rise, px);
    }
    while (folk[k]) put(c, folk[k]!.name, folk[k]!.x, folk[k]!.y, 0.62, px), k++;
    if (town.tier === 0) {
      const flicker = 1 + Math.sin(f.time * 9 + town.place.id) * 0.12;
      put(c, 'fireGlow', cell.x, cell.y + 6, 0.8, px);
      put(c, 'firewood', cell.x, cell.y + 2, 1, px);
      put(c, 'flame', cell.x, cell.y + 7, 1, px, (5 + 8 * flicker) / 13);
    }
    if (close && (!fresh || f.grown > 0.9)) {
      plan.smoke.forEach(([x, y], n) => {
        for (let i = 0; i < 3; i++) {
          const u = (f.time * 0.3 + i / 3 + n * 0.19) % 1;
          c.fillStyle = `rgba(160,160,160,${0.35 * (1 - u)})`;
          c.beginPath();
          c.arc(x + u * 6, y - 6 - u * 22, 2 + u * 4, 0, 6.283);
          c.fill();
        }
      });
    }
  }

  #write(text: string, x: number, y: number, font: string, halo: number, ink: string, alpha = 1, spacing = 0): void {
    const { c } = this;
    c.font = font;
    c.lineWidth = halo;
    c.lineJoin = 'round';
    c.strokeStyle = THEMES[this.#theme].labelHalo;
    c.fillStyle = ink;
    if (!spacing) {
      c.textAlign = 'center';
      c.globalAlpha = alpha;
      c.strokeText(text, x, y);
      c.fillText(text, x, y);
      c.globalAlpha = 1;
      return;
    }
    c.textAlign = 'left';
    const letters = [...text];
    const widths = letters.map((l) => c.measureText(l).width);
    const start = x - (widths.reduce((a, b) => a + b, 0) + spacing * (letters.length - 1)) / 2;
    for (const stroke of [true, false]) {
      let at = start;
      c.globalAlpha = stroke ? alpha * 0.8 : alpha;
      letters.forEach((l, i) => {
        if (stroke) c.strokeText(l, at, y);
        else c.fillText(l, at, y);
        at += widths[i]! + spacing;
      });
    }
    c.globalAlpha = 1;
    c.textAlign = 'center';
  }
  #labels(scene: Scene, f: Frame): void {
    const { c } = this;
    const { cam } = f;
    const { z } = cam;
    const t = THEMES[this.#theme];
    const inks = civColours(this.#theme);
    const used: [number, number, number, number][] = [];
    const room = (l: number, tp: number, r: number, b: number): boolean => {
      if (used.some((u) => l < u[2] && r > u[0] && tp < u[3] && b > u[1])) return false;
      used.push([l, tp, r, b]);
      return true;
    };
    const title = '"Space Grotesk", "Segoe UI", sans-serif';
    const body = 'Inter, "Segoe UI", sans-serif';
    const fogged = (i: number): boolean => !f.lifted && scene.world.fog[i] === 2;
    const appear = f.before === undefined ? 1 : clamp(f.grown * 2 - 1);

    if (f.stage === 0 && z >= 0.6) {
      this.#firstNames(f);
      return;
    }
    const order = [...scene.world.towns].sort((a, b) => Number(b.capital) - Number(a.capital) || b.tier - a.tier || b.people - a.people);
    // Badges first, so names never cover them.
    const badge = (town: Town): number => (town.capital ? 1.15 : [0.62, 0.7, 0.8, 0.95][town.tier]!) * clamp(z / 0.3, 0.72, 1);
    const shown = order.filter((town) => {
      const { cell } = town.place;
      if (fogged(cell.i)) return false;
      if (!town.capital && z < 0.24 && town.tier < 3) return false;
      if (!town.capital && z < 0.36 && town.tier < 2) return false;
      const [x, y] = this.toScreen(cell.x, cell.y, cam);
      return x > -120 && x < this.width + 120 && y > -90 && y < this.height + 90;
    });
    if (z < 0.6) {
      for (const town of shown) {
        const [x, y] = this.toScreen(town.place.cell.x, town.place.cell.y, cam);
        const size = badge(town) * pop(appear);
        const name = town.capital ? `stage${town.stage}@${town.place.civ}` : `tier:${TIERS[town.tier].toLowerCase()}@${town.place.civ}`;
        put(c, name, x, y - (z > 0.33 ? 26 : 0) * z, size, this.#sharp);
        used.push([x - 12 * size, y - 12 * size - (z > 0.33 ? 26 * z : 0), x + 12 * size, y + 12 * size]);
      }
      for (const { titles, civ, stage } of scene.countries) {
        const text = CIVS[civ]!.name.toUpperCase();
        c.font = `600 100px ${title}`;
        const unit = c.measureText(text).width / 100;
        let done = false;
        for (const part of [1, 0.75, 0.55]) {
          for (const place of titles) {
            const wide = place.width * z * 0.82;
            const size = Math.min(z < 0.3 ? 30 : 38, place.tall * z * 0.42, wide / (unit + (text.length - 1) * 0.28)) * part;
            if (size < 9.5) continue;
            const spacing = Math.min(size * 1.1, (wide * part - unit * size) / Math.max(1, text.length - 1));
            const [x, y] = this.toScreen(place.x, place.y, cam);
            const half = (unit * size + spacing * (text.length - 1)) / 2;
            const row = CELLS.filter((h) => h.y === place.y && Math.abs(h.x - place.x) < place.width / 2);
            if (row.filter((h) => fogged(h.i)).length > row.length * 0.2 || !room(x - half, y - size * 0.8, x + half, y + size * 0.55 + 12)) continue;
            this.#write(text, x, y, `600 ${size}px ${title}`, size * 0.14 + 2, darker(inks[civ]!, this.#theme), appear, spacing);
            const kind = civ === 1 && scene.world.stageOf[0] === 4 ? 'Loyal to Ashvale' : STAGES[stage]!;
            this.#write(kind, x, y + size * 0.45 + 11, `500 ${clamp(size * 0.45, 10.5, 15)}px ${body}`, 3, t.label, appear * 0.85);
            done = true;
            break;
          }
          if (done) break;
        }
      }
    }
    for (const town of shown) {
      const { cell, name } = town.place;
      const plan = scene.plans.find((p) => p.town === town)!;
      const least = z < 0.6 && !town.capital && town.tier < (z < 0.42 ? 3 : z < 0.5 ? 2 : 1);
      if (least) continue;
      const near = z >= 0.6;
      const middle = town.tier ? (plan.box[0] + plan.box[2]) / 2 : cell.x;
      const [x, base] = this.toScreen(near ? middle : cell.x, near ? (town.tier ? plan.box[3] - 24 : cell.y + 44) : cell.y, cam);
      const y = near ? base + 18 : base + 12 * badge(town) + 13 - (z > 0.33 ? 26 * z : 0);
      const size = near ? [13, 13.5, 15, 17][town.tier]! : town.capital ? 13.5 : 12;
      c.font = `600 ${size}px ${title}`;
      const half = c.measureText(name).width / 2;
      if (!room(x - half - 2, y - size, x + half + 2, y + (near ? 18 : 3))) continue;
      this.#write(name, x, y, `600 ${size}px ${title}`, 4, t.label, appear);
      const regions = town.span.length > 1 ? ` · ${town.span.length} regions` : '';
      if (near) this.#write(`${TIERS[town.tier]} · ${town.people} people${regions}`, x, y + 15, `500 ${town.tier > 1 ? 12 : 11}px ${body}`, 3, t.label, appear * 0.85);
    }
  }
  /** The names in the first valley, as in mockup 0.1. */
  #firstNames(f: Frame): void {
    const { c } = this;
    const { cam } = f;
    const t = THEMES[this.#theme];
    const write = (text: string, sub: string, col: number, row: number, dy: number): void => {
      const [x, y] = this.toScreen(WIDE * (col + 0.5 * (Math.floor(row) & 1)), 1.5 * R * row, cam);
      c.font = `600 ${sub ? 15 : 13}px "Space Grotesk", sans-serif`;
      if (x - c.measureText(text).width / 2 < 10) return;
      this.#write(text, x, y + dy, c.font, 4, t.label);
      if (sub) this.#write(sub, x, y + dy + 16, '500 12px Inter, sans-serif', 3, t.label);
    };
    write('Ashvale', 'Camp · 10 people', 5, 6, 84 * cam.z + 8);
    for (const [name, col, row] of [['Woods', 4.5, 3], ['River', 6.35, 4.6], ['Marsh', 3, 7], ['Lake', 2.6, 8.9]] as const) write(name, '', col, row, 4);
    const [sx, sy] = this.toScreen(...centre(12, 6), cam);
    for (let i = 0; i < 16; i++) {
      const u = (i / 16 + f.time * 0.05) % 1;
      const x = sx + Math.sin(u * 6 + f.time * 0.4) * 12 * u + u * 34;
      const y = sy - 10 * cam.z - u * 130;
      const r = 9 + u * 30;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(112,120,117,${0.55 * 0.9 * Math.min(1, u * 8) * (1 - u)})`);
      g.addColorStop(1, 'rgba(112,120,117,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, 6.283);
      c.fill();
    }
  }

  /** The small map: land, countries, fog and the view. */
  small(canvas: HTMLCanvasElement, f: Frame): void {
    const c = canvas.getContext('2d')!;
    const t = THEMES[this.#theme];
    const inks = civColours(this.#theme);
    const scene = sceneAt(f.stage);
    const k = canvas.width / WORLD_W;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingQuality = 'high';
    c.drawImage(this.bake(), 0, 0, canvas.width, canvas.height);
    c.setTransform(k, 0, 0, canvas.height / WORLD_H, -LEFT * k, (-TOP * canvas.height) / WORLD_H);
    for (const country of scene.countries) {
      c.fillStyle = inks[country.civ]!;
      c.globalAlpha = 0.75;
      c.fill(country.fill);
    }
    c.globalAlpha = 1;
    if (!f.lifted) {
      c.fillStyle = t.fog2;
      c.fill(scene.fog);
      c.fillStyle = t.fog;
      c.globalAlpha = 0.5;
      c.fill(scene.haze);
      c.globalAlpha = 1;
    }
    const { x, y, z } = f.cam;
    c.strokeStyle = t.label;
    c.lineWidth = 3 / k;
    c.strokeRect(x - this.width / 2 / z, y - this.height / 2 / z, this.width / z, this.height / z);
  }
  /** A badge as a picture for the buttons. */
  icon(name: string): string {
    return picture(name).levels[0]!.toDataURL();
  }
}

function along(line: Spot[], u: number): Spot {
  const at = u * (line.length - 1);
  const i = Math.min(line.length - 2, Math.floor(at));
  const a = line[i]!;
  const b = line[i + 1]!;
  return [mix(a[0], b[0], at - i), mix(a[1], b[1], at - i)];
}
/** A people's colour, deep enough to read as letters. */
function darker(ink: string, theme: ThemeName): string {
  const n = parseInt(ink.slice(1), 16);
  const part = (shift: number): number => Math.round(mix((n >> shift) & 255, theme === 'light' ? 0 : 255, 0.42));
  return `rgb(${part(16)},${part(8)},${part(0)})`;
}
export type { Nature };
export { S3 };
