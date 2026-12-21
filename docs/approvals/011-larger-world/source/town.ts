import { CELLS, corner, R, random, riverPoint, type Spot, toRiver } from './land.ts';
import type { Town } from './peoples.ts';

/** One standing thing. Things are drawn from back to front, by `y`. */
export interface Thing {
  name: string;
  x: number;
  y: number;
  size: number;
  /** When it appears while a place grows, from 0 to 1. */
  born: number;
  wall?: [Spot, Spot, 'stone' | 'wood'];
}
export interface Walk {
  from: Spot;
  to: Spot;
  start: number;
  speed: number;
  look: number;
}
export interface Plan {
  town: Town;
  things: Thing[];
  fields: { x: number; y: number; turn: number }[];
  streets: Spot[][];
  bridges: { x: number; y: number; turn: number }[];
  squares: [x: number, y: number, radius: number][];
  ground: Path2D;
  /** The outside line of its regions. */
  rim: Path2D;
  walks: Walk[];
  smoke: Spot[];
  box: [left: number, top: number, right: number, bottom: number];
}

/** The outside line of some regions, rounded off. */
export function outline(cells: readonly number[], inset: number, round = 2): Spot[][] {
  const next = new Map<string, Spot[]>();
  const key = (p: Spot): string => `${Math.round(p[0])},${Math.round(p[1])}`;
  const own = new Set(cells);
  for (const i of cells) {
    const h = CELLS[i]!;
    h.nb.forEach((n, e) => {
      if (own.has(n)) return;
      const a = corner(h.x, h.y, e);
      next.set(key(a), [...(next.get(key(a)) ?? []), a, corner(h.x, h.y, (e + 1) % 6)]);
    });
  }
  const loops: Spot[][] = [];
  while (next.size) {
    const [start] = next.keys();
    let at = start!;
    const loop: Spot[] = [];
    while (next.has(at)) {
      const found = next.get(at)!;
      const a = found.shift()!;
      const b = found.shift()!;
      if (!found.length) next.delete(at);
      loop.push(a);
      at = key(b);
    }
    let line = loop.map((p, i): Spot => {
      const a = loop[(i + loop.length - 1) % loop.length]!;
      const b = loop[(i + 1) % loop.length]!;
      const nx = b[1] - a[1];
      const ny = a[0] - b[0];
      const n = Math.hypot(nx, ny) || 1;
      return [p[0] - (nx / n) * inset, p[1] - (ny / n) * inset];
    });
    for (let k = 0; k < round; k++) {
      line = line.flatMap((p, i): Spot[] => {
        const q = line[(i + 1) % line.length]!;
        return [
          [p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25],
          [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75],
        ];
      });
    }
    loops.push(line);
  }
  return loops;
}

export function trace(loops: Spot[][]): Path2D {
  const path = new Path2D();
  for (const loop of loops) {
    loop.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
  }
  return path;
}

/** The shape of a rope pulled tight around some points. */
function rope(points: Spot[]): Spot[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Spot[]): Spot[] => {
    const out: Spot[] = [];
    for (const p of list) {
      while (out.length > 1) {
        const a = out[out.length - 2]!;
        const b = out[out.length - 1]!;
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half(sorted.reverse())];
}
/** Points at even steps along a closed line. */
function evenly(loop: Spot[], step: number): Spot[] {
  const out: Spot[] = [];
  let left = 0;
  loop.forEach((a, i) => {
    const b = loop[(i + 1) % loop.length]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (; left < length; left += step) out.push([a[0] + ((b[0] - a[0]) * left) / length, a[1] + ((b[1] - a[1]) * left) / length]);
    left -= length;
  });
  return out;
}

export function toLine(x: number, y: number, a: Spot, b: Spot): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - a[0] - dx * u, y - a[1] - dy * u);
}

/** How deep inside a shape a point lies. Below zero is outside. */
function depthIn(loops: Spot[][], x: number, y: number): number {
  let odd = false;
  let best = 1e9;
  for (const loop of loops) {
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i]!;
      const b = loop[(i + 1) % loop.length]!;
      best = Math.min(best, toLine(x, y, a, b));
      if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
    }
  }
  return odd ? best : -best;
}

/** Which homes a camp, village, town and city have, their size, spacing and how full it is. */
const HOMES = [
  { names: ['hut', 'tent'], size: 0.7, x: 40, y: 34, fill: 0 },
  { names: ['hut', 'hut', 'villageHouse'], size: 0.62, x: 24, y: 20, fill: 1.3 },
  { names: ['villageHouse', 'villageCottage', 'townHouse', 'townRow'], size: 0.5, x: 20, y: 16.5, fill: 1 },
  { names: ['townHouse', 'townRow', 'townHouse', 'villageHouse'], size: 0.46, x: 16.5, y: 13.5, fill: 1.15 },
] as const;

export function planTown(town: Town, held: (i: number) => boolean): Plan {
  const { place, tier, span, capital, stage } = town;
  const rd = random(place.id * 911 + tier * 53 + 17);
  // Walls: stakes around towns, and stone around the older part of a city.
  const walled = tier === 3 ? span.slice(0, Math.max(3, span.length - 3)) : tier === 2 && stage < 4 ? span : [];
  const ring = walled.length ? [evenly(rope(outline(walled, tier === 3 ? 14 : 12).flat()), 11)] : [];
  const outside = outline(span, tier === 3 ? 7 : 10);
  const loops = [...outside, ...ring];
  const deep = (x: number, y: number): number => Math.max(depthIn(outside, x, y), ring.length ? depthIn(ring, x, y) : -1e9);
  const things: Thing[] = [];
  const blocked: [x: number, y: number, radius: number][] = [];
  const streets: Spot[][] = [];
  const bridges: Plan['bridges'] = [];
  const squares: Plan['squares'] = [];
  const smoke: Spot[] = [];
  const own = (name: string): string => `${name}@${place.civ}`;
  const add = (name: string, x: number, y: number, size: number, clear = 0): void => {
    things.push({ name, x, y, size, born: rd() });
    if (clear) blocked.push([x, y, clear]);
  };
  const toStreet = (x: number, y: number): number => {
    let best = 1e9;
    for (const [a, b] of streets) best = Math.min(best, toLine(x, y, a!, b!));
    return best;
  };

  // The middle of each region, moved off the river.
  const middles = span.map((i): Spot => {
    const { x, y } = CELLS[i]!;
    const water = riverPoint(x, y);
    if (!water) return [x, y];
    const away = Math.hypot(x - water[0], y - water[1]);
    if (away > 34) return [x, y];
    if (away < 1) return [x + 34, y];
    const push = (34 - away) / away;
    return [x + (x - water[0]) * push, y + (y - water[1]) * push];
  });
  const middle = (k: number): Spot => middles[Math.min(k, middles.length - 1)]!;
  const [cx, cy] = middle(0);

  /** Puts something on the free spot nearest to where it should stand. */
  const build = (name: string, near: Spot, size: number, room: number, margin = 12): Spot | undefined => {
    for (let k = 0; k < 160; k++) {
      const away = Math.sqrt(k) * 6;
      const x = near[0] + Math.cos(k * 2.39996) * away;
      const y = near[1] + Math.sin(k * 2.39996) * away * 0.85;
      if (deep(x, y) < margin || toRiver(x, y) < room + 7 || toStreet(x, y) < room * 0.55 + 2) continue;
      if (blocked.some(([bx, by, br]) => Math.hypot((x - bx) * 0.95, (y - by) * 1.25) < br + room)) continue;
      add(name, x, y, size, room);
      return [x, y];
    }
    return undefined;
  };

  // A street joins each region to the nearest older one, with a bridge over the river.
  if (tier > 0) {
    for (let k = 1; k < span.length; k++) {
      const b = middle(k);
      let a = middle(0);
      let best = 1e9;
      for (let j = 0; j < k; j++) {
        const m = middle(j);
        const d = Math.hypot(m[0] - b[0], m[1] - b[1]);
        if (CELLS[span[k]!]!.nb.includes(span[j]!) && d < best) {
          best = d;
          a = m;
        }
      }
      streets.push([a, b]);
      for (let u = 0; u <= 1; u += 0.02) {
        const x = a[0] + (b[0] - a[0]) * u;
        const y = a[1] + (b[1] - a[1]) * u;
        if (toRiver(x, y) > 1.8) continue;
        bridges.push({ x, y, turn: Math.atan2(b[1] - a[1], b[0] - a[0]) });
        break;
      }
    }
  }

  if (tier === 0) {
    const young = stage === 0;
    for (const [x, y] of [[-24, -8], [4, -20], [30, -6]] as const) {
      add(young || rd() < 0.45 ? 'tent' : 'hut', cx + x, cy + y, young ? 0.9 : 0.72);
    }
    if (!young) add('hut', cx - 8, cy + 26, 0.7);
    add('basket', cx + 24, cy + 14, 0.9);
    smoke.push([cx, cy]);
  } else if (tier === 1) {
    squares.push([cx, cy + 6, 19]);
    blocked.push([cx, cy + 6, 15]);
    build('longhouse', [cx, cy - 26], 0.78, 16, 4);
    build(own('totem'), [cx + 25, cy + 14], 0.85, 5);
    build('well', [cx - 26, cy + 14], 0.8, 7);
    const second = middles[1] ?? [cx + 26, cy + 34];
    build('storehouse', second, 0.95, 13);
    const fold = build('fold', [second[0] - 26, second[1] + 18], 0.8, 14, 14);
    if (fold) for (let i = 0; i < 4; i++) add('sheep', fold[0] - 9 + i * 5.6, fold[1] + (i % 2) * 3.4, 0.8);
    smoke.push([cx, cy]);
  } else {
    const city = tier === 3;
    const plaza = city && capital ? 30 : 23;
    squares.push([cx, cy + 10, plaza]);
    if (capital && stage >= 3) {
      add(own('castle'), cx, cy - 26, city ? 0.8 : 0.7, 36);
      smoke.push([cx + 24, cy - 60]);
    } else if (capital) add(own('chiefHall'), cx, cy - 26, 0.86, 32);
    else add(own('townHall'), cx, cy - 22, 0.66, 19);
    blocked.push([cx, cy + 10, plaza - 2]);
    add('well', cx, cy + 14, 0.75);
    const stalls = city ? [[-18, 6], [18, 6], [-12, 22], [13, 22]] : [[-14, 8], [14, 10]];
    for (const [x, y] of stalls) add('market', cx + x!, cy + y!, 0.62);
    if (city) {
      const great = capital && stage === 4;
      build(great ? 'dome' : 'landmark', middle(1), great ? 1 : 1.25, great ? 34 : 23);
      build('school', middle(3), 0.85, 20);
      const statue = build('statue', middle(2), 0.95, 13);
      if (statue) {
        squares.push([statue[0], statue[1] + 2, 15]);
        for (const [x, y] of [[-12, 4], [12, 4], [0, 12]] as const) add('tree', statue[0] + x, statue[1] + y, 0.55);
      }
      if (span.length > 5) {
        build('landmark', middle(5), 1.1, 21);
        build('market', middle(6), 0.7, 11);
      }
      build('kiln', [middle(4)[0] + 20, middle(4)[1] - 10], 0.8, 9);
      build('smithy', [middle(4)[0] - 20, middle(4)[1] + 10], 0.8, 11);
    }
    build('smithy', [middle(2)[0] + 22, middle(2)[1] + 20], 0.85, 11);
    build('kiln', [middle(1)[0] - 28, middle(1)[1] + 18], 0.8, 9);
    build('storehouse', [middle(2)[0] - 24, middle(2)[1] - 18], 0.85, 13);
    const last = middle(span.length - 1);
    build('mill', [last[0] + 26, last[1] - 26], 0.9, 11, 8);
  }

  // Boats and docks, on the river and on the coast.
  if (tier > 0) {
    for (const i of span) {
      const { x, y } = CELLS[i]!;
      const water = riverPoint(x, y);
      if (!water || Math.hypot(water[0] - x, water[1] - y) > 52) continue;
      add('dock', water[0] - 9, water[1], 0.62, 10);
      add('boat', water[0] + 3, water[1] + 9, 0.6);
      break;
    }
    const shore = span.map((i) => CELLS[i]!).find((h) => h.coast);
    if (shore) {
      const sea = CELLS[shore.nb.find((n) => n >= 0 && CELLS[n]!.t === 'water')!]!;
      const out = (u: number): Spot => [shore.x + (sea.x - shore.x) * u, shore.y + (sea.y - shore.y) * u];
      add('dock', ...out(0.52), 0.95, 14);
      add('boat', out(0.7)[0], out(0.7)[1] + 8, 0.8);
      if (tier === 3) add(own('ship'), out(0.95)[0] + 10, out(0.95)[1] - 8, 0.8);
    }
  }

  const kind = tier === 3 ? 'stone' : 'wood';
  for (const loop of ring) {
    loop.forEach((a, i) => {
      const b = loop[(i + 1) % loop.length]!;
      const x = (a[0] + b[0]) / 2;
      const y = (a[1] + b[1]) / 2;
      if (toRiver(x, y) < 11) return;
      things.push({ name: 'wall', x, y, size: 1, born: rd(), wall: [a, b, kind] });
      if (kind === 'stone' && i % 6 === 0 && toRiver(a[0], a[1]) > 14) things.push({ name: 'tower', x: a[0], y: a[1] + 1, size: 0.72, born: rd() });
      if (kind === 'wood' && i % 12 === 5) things.push({ name: own('woodTower'), x: a[0], y: a[1], size: 0.62, born: rd() });
    });
  }
  if (tier === 3 && ring[0]) {
    const lowest = (p: Spot): number => p[1] - Math.abs(p[0] - cx) * 0.6 - (toRiver(p[0], p[1]) < 22 ? 500 : 0);
    const [x, y] = ring[0].reduce((a, b) => (lowest(b) > lowest(a) ? b : a));
    things.push({ name: own('gate'), x, y: y + 2, size: 0.95, born: rd() });
    // The way to the gate stays open.
    blocked.push([x, y + 12, 16], [x, y + 32, 12]);
  }

  // Homes stand in rows, close together in the middle.
  const edge = loops.flat();
  const xs = edge.map((p) => p[0]);
  const ys = edge.map((p) => p[1]);
  const box: Plan['box'] = [Math.min(...xs), Math.min(...ys) - 40, Math.max(...xs), Math.max(...ys) + 20];
  const homes = HOMES[tier];
  if (tier > 0) {
    for (let y = box[1], row = 0; y < box[3]; y += homes.y, row++) {
      for (let x = box[0] + (row % 2) * homes.x * 0.5; x < box[2]; x += homes.x) {
        const px = x + (rd() - 0.5) * homes.x * 0.3;
        const py = y + (rd() - 0.5) * homes.y * 0.3;
        const pick = rd();
        const keep = rd();
        const depth = deep(px, py);
        if (depth < (tier === 1 ? 3 : 9) || toRiver(px, py) < 15 || toStreet(px, py) < [0, 7, 8, 8.5][tier]!) continue;
        if (blocked.some(([bx, by, br]) => Math.hypot((px - bx) * 0.95, (py - by) * 1.2) < br + (tier === 1 ? 5 : 3))) continue;
        if (ring.some((loop) => loop.some((a, i) => toLine(px, py, a, loop[(i + 1) % loop.length]!) < 9))) continue;
        if (keep > homes.fill * Math.min(1, 0.45 + depth / 40)) {
          if (keep > 0.7) add('tree', px, py, 0.5);
          continue;
        }
        let name: string = homes.names[Math.floor(pick * homes.names.length)]!;
        if (tier === 3 && Math.hypot(px - cx, py - cy) > R * 1.5 && pick > 0.5) name = pick > 0.75 ? 'villageCottage' : 'villageHouse';
        if (tier === 1 && stage < 2) name = 'hut';
        things.push({ name, x: px, y: py, size: homes.size * (0.94 + rd() * 0.12), born: rd() });
        if (rd() > 0.86) smoke.push([px + 4, py - 14]);
      }
    }
  }
  things.sort((a, b) => a.y - b.y);

  // Fields lie in the open land next to the homes.
  const fields: Plan['fields'] = [];
  const near = [...new Set(span.flatMap((i) => CELLS[i]!.nb))].filter(
    (n) => n >= 0 && !span.includes(n) && ['plains', 'wetland'].includes(CELLS[n]!.t) && held(n),
  );
  near.forEach((n, k) => {
    if (tier === 0 || (k % 2 && tier < 3)) return;
    const h = CELLS[n]!;
    const turn = rd() * 0.5 - 0.25;
    for (let i = 0; i < (tier === 1 ? 4 : 6); i++) {
      const u = (i % 3) * 19 - 19;
      const v = Math.floor(i / 3) * 14 - 7;
      const x = h.x + u * Math.cos(turn) - v * Math.sin(turn);
      const y = h.y + u * Math.sin(turn) + v * Math.cos(turn);
      if (rd() > 0.12 && toRiver(x, y) > 18) fields.push({ x, y, turn });
    }
  });

  // A tribe meets at standing stones outside its first village.
  if (capital && stage === 1) {
    const meeting = near.find((n, k) => k % 2 && toRiver(CELLS[n]!.x, CELLS[n]!.y) > 40);
    if (meeting !== undefined) things.push({ name: 'stones', x: CELLS[meeting]!.x, y: CELLS[meeting]!.y, size: 1, born: 0.5 });
    things.sort((a, b) => a.y - b.y);
  }

  // People walk between the squares and the fields.
  const ends: Spot[] = [[cx, cy + 12], ...middles.slice(1), ...near.slice(0, 5).map((n): Spot => [CELLS[n]!.x, CELLS[n]!.y])];
  const walks = Array.from({ length: [4, 9, 16, 34][tier]! }, (_, i): Walk => {
    const a = ends[Math.floor(rd() * middles.length)]!;
    const b = ends[i % ends.length]!;
    return {
      from: [a[0] + (rd() - 0.5) * 26, a[1] + (rd() - 0.5) * 16],
      to: [b[0] + (rd() - 0.5) * 34, b[1] + (rd() - 0.5) * 22],
      start: rd() * 6.28,
      speed: 0.1 + rd() * 0.12,
      look: i % 10,
    };
  });
  return { rim: trace(outline(span, 4)), town, things, fields, streets, bridges, squares, ground: trace([...outline(span, tier === 1 ? 14 : 4), ...ring.map((loop) => [...loop])]), walks, smoke, box };
}
