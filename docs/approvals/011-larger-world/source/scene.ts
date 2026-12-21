import { CELLS, COLS, corner, hasRiver, idAt, R, random, type Spot, steps, toRiver, WIDE } from './land.ts';
import { CIVS, type Town, type World, worldAt } from './peoples.ts';
import { outline, type Plan, planTown, toLine, trace } from './town.ts';
import { clearOfCamp } from './camp.ts';

/** Everything that is drawn for one stage, worked out once. */
export interface Road {
  land: Spot[][];
  sea: Spot[][];
  bridges: { x: number; y: number; turn: number }[];
}
export interface Country {
  civ: number;
  stage: number;
  fill: Path2D;
  edge: Path2D;
  band: Path2D;
  provinces: Path2D;
  roads: Road[];
  marks: { name: string; x: number; y: number; size: number }[];
  /** Where its long name can stand, the best place first. */
  titles: { x: number; y: number; width: number; tall: number }[];
}
export interface Nature {
  name: string;
  x: number;
  y: number;
  size: number;
}
export interface Scene {
  world: World;
  plans: Plan[];
  countries: Country[];
  fog: Path2D;
  haze: Path2D;
  clouds: Path2D;
  bigClouds: Path2D;
  nature: (i: number) => Nature[];
  tufts: (i: number) => Spot[];
  seats: Map<number, Town>;
}

const hexes = (cells: number[], rr: number): Path2D => {
  const path = new Path2D();
  for (const i of cells) {
    const { x, y } = CELLS[i]!;
    for (let k = 0; k < 6; k++) {
      const p = corner(x, y, k, rr);
      if (k) path.lineTo(...p);
      else path.moveTo(...p);
    }
    path.closePath();
  }
  return path;
};

/** What grows and stands on a region. In the valley every tree is exactly where the mockup has it. */
const wild = new Map<number, { all: Nature[]; tufts: Spot[] }>();
export function landscape(i: number): { all: Nature[]; tufts: Spot[] } {
  const old = wild.get(i);
  if (old) return old;
  const { c, r, x, y, t } = CELLS[i]!;
  const rd = random(c * 7919 + r * 104729 + 3);
  const scatter = (reach: number, flat = 1): Spot => {
    const angle = rd() * 6.283;
    const away = Math.sqrt(rd()) * R * reach;
    return [x + Math.cos(angle) * away, y + Math.sin(angle) * away * flat];
  };
  const cold = r < -14 + ((c * 7) % 3);
  const trees: Nature[] = [];
  const tree = ([tx, ty]: Spot, radius: number, name = cold ? 'snowTree' : 'tree'): void => void trees.push({ name, x: tx, y: ty, size: radius / 8 });
  if (t === 'forest') for (let k = 0; k < 22; k++) tree(scatter(0.78, 0.9), 5 + rd() * 3);
  if (t === 'plains' || t === 'wetland') for (let k = 0; k < 3; k++) if (rd() > 0.4) tree(scatter(0.7), 4 + rd() * 2);
  if (t === 'tundra') for (let k = 0; k < 3; k++) if (rd() > 0.55) tree(scatter(0.7), 4 + rd() * 2, 'snowTree');
  if (t === 'desert') for (let k = 0; k < 3; k++) if (rd() > (hasRiver(i) ? 0.2 : 0.78)) tree(scatter(0.7), 6 + rd() * 2, 'palm');
  if (t === 'wetland' && (c < 0 || c > 17 || r < 0 || r > 11)) for (let k = 0; k < 3; k++) tree(scatter(0.7), 5, 'reeds');
  const tufts = Array.from({ length: 10 }, () => scatter(0.8));
  const peaks: Nature[] = [];
  for (let k = 0; k < 3; k++) {
    if (t === 'mountain') peaks.push({ name: 'mountain', x: x - 20 + k * 18 + rd() * 6, y: y + 8 - rd() * 10, size: (16 + rd() * 8) / 20 });
    if (t === 'hills') peaks.push({ name: 'hill', x: x - 22 + k * 20 + rd() * 6, y: y + 6 + rd() * 8, size: (12 + rd() * 5) / 20 });
  }
  trees.sort((a, b) => a.y - b.y);
  const river = hasRiver(i) && (c < 0 || c > 17 || r < 0 || r > 11);
  const fresh = { all: [...peaks, ...(river ? trees.filter((g) => toRiver(g.x, g.y) > 13) : trees)], tufts };
  wild.set(i, fresh);
  return fresh;
}

/** The same land seen from far away: fewer and larger drawings. */
const farWild = new Map<number, Nature[]>();
export function farLandscape(i: number): Nature[] {
  const old = farWild.get(i);
  if (old) return old;
  const { c, r, x, y, t } = CELLS[i]!;
  const rd = random(c * 4021 + r * 7907 + 11);
  const out: Nature[] = [];
  const cold = r < -14 + ((c * 7) % 3);
  if (t === 'mountain') out.push({ name: 'mountain', x: x - 20 + rd() * 8, y: y - 2, size: 1.5 + rd() * 0.5 }, { name: 'mountain', x: x + 20 + rd() * 8, y: y + 20, size: 1.3 + rd() * 0.4 });
  if (t === 'hills') out.push({ name: 'hill', x: x - 12, y: y - 4, size: 1.2 }, { name: 'hill', x: x + 18, y: y + 20, size: 1 });
  if (t === 'forest') for (let k = 0; k < 6; k++) out.push({ name: cold ? 'snowTree' : 'tree', x: x - 30 + (k % 3) * 30 + (rd() - 0.5) * 18, y: y - 18 + Math.floor(k / 3) * 36 + (rd() - 0.5) * 18, size: 1.35 + rd() * 0.5 });
  if ((t === 'plains' || t === 'tundra') && rd() > 0.72) out.push({ name: cold ? 'snowTree' : 'tree', x: x + (rd() - 0.5) * 50, y: y + (rd() - 0.5) * 40, size: 1.1 });
  if (t === 'desert' && rd() > 0.86) out.push({ name: 'palm', x, y, size: 1.8 });
  out.sort((a, b) => a.y - b.y);
  farWild.set(i, out);
  return out;
}

export const cellPaths = (cells: number[]): Path2D => hexes(cells, R + 0.6);

/** Long names stand where a country is widest, away from its first town. */
function titleOf(cells: number[], capital: number, owner: Int16Array, civ: number): Country['titles'] {
  const seat = CELLS[capital]!;
  const rows = new Map<number, number[]>();
  for (const i of cells) rows.set(CELLS[i]!.r, [...(rows.get(CELLS[i]!.r) ?? []), i]);
  const found: (Country['titles'][number] & { score: number })[] = [];
  for (const [, row] of rows) {
    row.sort((a, b) => a - b);
    let run: number[] = [];
    const close = (): void => {
      if (run.length < 2) return;
      const a = CELLS[run[0]!]!;
      const b = CELLS[run[run.length - 1]!]!;
      const middle = CELLS[run[run.length >> 1]!]!;
      let up = 0;
      let down = 0;
      while (up < 6 && owner[middle.i - COLS * (up + 1)] === civ) up++;
      while (down < 6 && owner[middle.i + COLS * (down + 1)] === civ) down++;
      const tall = Math.min(up, down) * 2 + 1;
      const crowded = Math.abs(seat.r - middle.r) < 3 && Math.abs(seat.c - middle.c) < run.length / 2 + 2 ? 0.45 : 1;
      const score = run.length * Math.min(1, tall / 5) * crowded;
      found.push({ x: (a.x + b.x) / 2, y: a.y, width: b.x - a.x + WIDE, tall: tall * 1.5 * R, score });
    };
    for (const i of row) {
      if (run.length && i !== run[run.length - 1]! + 1) {
        close();
        run = [];
      }
      run.push(i);
    }
    close();
  }
  return found.sort((a, b) => b.score - a.score).slice(0, 14);
}

function roadOf(cells: number[]): Road {
  const out: Road = { land: [], sea: [], bridges: [] };
  let line: Spot[] = [];
  let wet = false;
  const end = (): void => {
    if (line.length > 1) (wet ? out.sea : out.land).push(line);
  };
  cells.forEach((i, k) => {
    const h = CELLS[i]!;
    const sea = h.t === 'water';
    const at: Spot = [h.x, h.y];
    if (k && sea !== wet) {
      const last = line[line.length - 1]!;
      const shore: Spot = [(last[0] + at[0]) / 2, (last[1] + at[1]) / 2];
      line.push(shore);
      end();
      line = [shore];
    }
    wet = sea;
    line.push(at);
  });
  end();
  for (const road of out.land) {
    let away = true;
    for (let k = 1; k < road.length; k++) {
      const [ax, ay] = road[k - 1]!;
      const [bx, by] = road[k]!;
      for (let u = 0; u < 1; u += 0.03) {
        const x = ax + (bx - ax) * u;
        const y = ay + (by - ay) * u;
        const d = toRiver(x, y);
        if (d < 3 && away) {
          out.bridges.push({ x, y, turn: Math.atan2(by - ay, bx - ax) });
          away = false;
        } else if (d > 20) away = true;
      }
    }
  }
  return out;
}

function countryOf(civ: number, world: World): Country {
  const stage = world.stageOf[civ]!;
  const cells = CELLS.filter((h) => world.owner[h.i] === civ).map((h) => h.i);
  const towns = world.towns.filter((t) => t.place.civ === civ);
  const edge = trace(outline(cells, 2, 0));
  const provinces = new Path2D();
  if (stage === 4) {
    for (const i of cells) {
      const h = CELLS[i]!;
      h.nb.forEach((n, e) => {
        if (n < i || world.owner[n] !== civ || world.province[n] === world.province[i]) return;
        provinces.moveTo(...corner(h.x, h.y, e));
        provinces.lineTo(...corner(h.x, h.y, (e + 1) % 6));
      });
    }
  }
  const marks: Country['marks'] = [];
  const spacing = [0, 5, 17, 19, 23][stage]!;
  const kind = ['', 'post', 'woodTower', 'fort', 'fort'][stage]!;
  if (stage) {
    for (const loop of outline(cells, stage === 1 ? 4 : 20, 0)) {
      loop.forEach(([x, y], k) => {
        if (k % spacing !== 2 || toRiver(x, y) < 20) return;
        if (towns.some((t) => t.span.some((i) => Math.hypot(CELLS[i]!.x - x, CELLS[i]!.y - y) < R * 1.3))) return;
        const near = CELLS.filter((h) => Math.abs(h.x - x) < 70 && Math.abs(h.y - y) < 70);
        if (stage > 1 && near.some((h) => h.t === 'water' || h.t === 'mountain')) return;
        if (near.some((h) => h.t === 'water' && Math.hypot(h.x - x, h.y - y) < 50)) return;
        marks.push({ name: `${kind}@${civ}`, x, y, size: stage === 1 ? 1 : stage === 2 ? 0.75 : 0.72 });
      });
    }
  }
  const linked = stage ? towns.filter((t) => t.place.link) : [];
  return {
    civ,
    stage,
    fill: hexes(cells, R),
    edge,
    band: trace(outline(cells, 9, 0)),
    provinces,
    roads: linked.map((t) => roadOf(t.place.link!)),
    marks: marks.sort((a, b) => a.y - b.y),
    titles: stage ? titleOf(cells, towns[0]!.place.cell.i, world.owner, civ) : [],
  };
}

const scenes = new Map<number, Scene>();
export function sceneAt(stage: number): Scene {
  const old = scenes.get(stage);
  if (old) return old;
  const world = worldAt(stage);
  const plans = world.towns.map((t) => planTown(t, (i) => world.owner[i] === t.place.civ));
  plans.sort((a, b) => a.town.place.cell.y - b.town.place.cell.y);
  const countries = CIVS.map((_, civ) => countryOf(civ, world));
  // One set of fields in a region, and none on a road.
  const ways = countries.flatMap((k) => k.roads.flatMap((road) => road.land)).flatMap((line) => line.slice(1).map((b, i) => [line[i]!, b] as const));
  const farmed = new Map<number, number>();
  for (const plan of plans) {
    plan.fields = plan.fields.filter((f) => {
      const r = Math.round(f.y / (1.5 * R));
      const cell = idAt(Math.round(f.x / WIDE - 0.5 * (r & 1)), r);
      const first = farmed.get(cell);
      if (first !== undefined && first !== plan.town.place.id) return false;
      farmed.set(cell, plan.town.place.id);
      return ways.every(([a, b]) => Math.abs(a[0] - f.x) > 200 || Math.abs(a[1] - f.y) > 200 || toLine(f.x, f.y, a, b) > 14);
    });
  }
  const hidden = CELLS.filter((h) => world.fog[h.i] === 2);
  const clouds = new Path2D();
  const bigClouds = new Path2D();
  const cloud = (path: Path2D, x: number, y: number, k: number): void => {
    path.moveTo(x - 14 * k + 14 * k * Math.cos(3.4), y + 6 * k + 14 * k * Math.sin(3.4));
    path.arc(x - 14 * k, y + 6 * k, 14 * k, 3.4, 5.6);
    path.arc(x + 10 * k, y, 16 * k, 3.6, 6);
  };
  for (const h of hidden) {
    cloud(clouds, h.x, h.y, 1);
    if ((h.c + (h.r >> 2)) % 5 === 0 && ((h.r % 4) + 4) % 4 === 0) cloud(bigClouds, h.x, h.y, 4);
  }

  // Trees give way to homes, streets, fields and roads.
  const busy = new Map<number, { x: number; y: number; room: number }[]>();
  const claim = (x: number, y: number, room: number): void => {
    const r = Math.round(y / (1.5 * R));
    const c = Math.round(x / WIDE - 0.5 * (r & 1));
    const cell = CELLS[idAt(c, r)];
    if (!cell) return;
    for (const n of [cell.i, ...cell.nb]) if (n >= 0) busy.set(n, [...(busy.get(n) ?? []), { x, y, room }]);
  };
  for (const { things, fields, streets } of plans) {
    for (const t of things) claim(t.x, t.y, t.name === 'wall' ? 9 : 15 * Math.max(0.8, t.size));
    for (const f of fields) claim(f.x, f.y, 14);
    for (const [a, b] of streets) for (let u = 0; u <= 1; u += 0.1) claim(a![0] + (b![0] - a![0]) * u, a![1] + (b![1] - a![1]) * u, 12);
  }
  for (const country of countries) {
    for (const road of country.roads) {
      for (const line of road.land) {
        for (let k = 1; k < line.length; k++) {
          for (let u = 0; u < 1; u += 0.15) claim(line[k - 1]![0] + (line[k]![0] - line[k - 1]![0]) * u, line[k - 1]![1] + (line[k]![1] - line[k - 1]![1]) * u, 9);
        }
      }
    }
    for (const m of country.marks) claim(m.x, m.y, 13);
  }
  const homeCamp = stage === 0 ? world.towns[0]!.place.cell : undefined;
  const kept = new Map<number, Nature[]>();
  const nature = (i: number): Nature[] => {
    const ready = kept.get(i);
    if (ready) return ready;
    const taken = busy.get(i) ?? [];
    const list = landscape(i).all.filter((g) => {
      if (homeCamp && steps(CELLS[i]!, homeCamp) < 3 && g.name === 'tree' && !clearOfCamp(g.x, g.y, homeCamp.x, homeCamp.y)) return false;
      return taken.every((b) => Math.hypot(b.x - g.x, b.y - g.y) > b.room);
    });
    kept.set(i, list);
    return list;
  };
  const grass = new Map<number, Spot[]>();
  const tufts = (i: number): Spot[] => {
    let list = grass.get(i);
    if (!list) {
      const taken = busy.get(i) ?? [];
      const built = plans.some((p) => p.town.tier > 0 && p.town.span.includes(i));
      list = built ? [] : landscape(i).tufts.filter(([x, y]) => taken.every((b) => Math.hypot(b.x - x, b.y - y) > b.room));
      grass.set(i, list);
    }
    return list;
  };
  const scene: Scene = {
    tufts,
    world,
    plans,
    countries,
    fog: hexes(hidden.map((h) => h.i), R + 0.8),
    haze: hexes(CELLS.filter((h) => world.fog[h.i] === 1).map((h) => h.i), R + 0.8),
    clouds,
    bigClouds,
    nature,
    seats: new Map(world.towns.map((t) => [t.place.id, t])),
  };
  scenes.set(stage, scene);
  return scene;
}
