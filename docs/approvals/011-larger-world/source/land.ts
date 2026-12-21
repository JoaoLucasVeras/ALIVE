import { campMap, cosmeticRandom } from '../../../../game/apps/client/src/render/sample-map.ts';

/** The world's land. Cell 0,0 is the corner of mockup 0.1's valley, so that valley sits here unchanged. */
export const WEST = -28;
export const NORTH = -26;
export const COLS = 100;
export const ROWS = 68;
export const R = 56;
export const S3 = Math.sqrt(3);
export const WIDE = S3 * R;

export type Terrain =
  | 'plains' | 'forest' | 'hills' | 'mountain' | 'water' | 'wetland' | 'desert' | 'tundra';
export interface Cell { i: number; c: number; r: number; x: number; y: number; t: Terrain; nb: number[]; coast: boolean }
export type Spot = [x: number, y: number];

export const random = cosmeticRandom;
export const centre = (c: number, r: number): Spot => [WIDE * (c + 0.5 * (r & 1)), 1.5 * R * r];
export const corner = (x: number, y: number, i: number, rr = R): Spot => {
  const a = (Math.PI / 180) * (60 * i - 30);
  return [x + rr * Math.cos(a), y + rr * Math.sin(a)];
};
/** Neighbours in the order of the hex's edges, as in the mockup. */
const NEXT = [
  [[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]],
  [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]],
] as const;
export const idAt = (c: number, r: number): number =>
  c < WEST || r < NORTH || c >= WEST + COLS || r >= NORTH + ROWS ? -1 : (r - NORTH) * COLS + c - WEST;
const cube = (c: number, r: number): [number, number] => [c - (r - (r & 1)) / 2, r];
export function steps(a: Cell, b: Cell): number {
  const [q, r] = cube(a.c, a.r);
  const [s, t] = cube(b.c, b.r);
  return Math.max(Math.abs(q - s), Math.abs(r - t), Math.abs(q + r - s - t));
}

function hash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), u = x - ix, v = y - iy;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const top = hash(ix, iy, seed) * (1 - a) + hash(ix + 1, iy, seed) * a;
  const low = hash(ix, iy + 1, seed) * (1 - a) + hash(ix + 1, iy + 1, seed) * a;
  return top * (1 - b) + low * b;
}
const rough = (x: number, y: number, seed: number): number =>
  noise(x, y, seed) * 0.55 + noise(x * 2.1, y * 2.1, seed + 1) * 0.3 + noise(x * 4.3, y * 4.3, seed + 2) * 0.15;

/** Continents and islands: middle, half width, half height. */
const LANDS = [
  [21, 5, 23.5, 27], [57, -7, 13, 16], [51, 27, 18, 11], [-15, 24, 9, 8], [-15, -13, 9, 9], [66, 11, 5, 5], [-20, 6, 3, 3],
] as const;
/** Mountain chains, from point to point. The first goes on from the valley's own mountains. */
const CHAINS: Spot[][] = [
  [[10, 0], [11, -4], [15, -8], [21, -11], [27, -16]], [[15, 3], [19, 5], [23, 4], [27, 8], [29, 14]],
  [[8, 21], [14, 23], [20, 27]], [[52, -17], [55, -10], [60, -5], [60, 1]], [[40, 26], [47, 24], [53, 28], [60, 27]],
  [[-18, -16], [-14, -12]], [[-18, 25], [-14, 22]],
];
function toChain(c: number, r: number): number {
  let best = 99;
  for (const chain of CHAINS) for (let i = 1; i < chain.length; i++) {
    const [ax, ay] = chain[i - 1]!, [bx, by] = chain[i]!;
    const u = Math.max(0, Math.min(1, ((c - ax) * (bx - ax) + (r - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    best = Math.min(best, Math.hypot(c - ax - (bx - ax) * u, r - ay - (by - ay) * u));
  }
  return best;
}

const valley = new Map(campMap().regions.map((g) => [`${g.cell.col},${g.cell.row}`, g.terrain]));
export const inValley = (c: number, r: number): boolean => c >= 0 && c < 18 && r >= 0 && r < 12;

function terrainAt(c: number, r: number): Terrain {
  const known = valley.get(`${c},${r}`);
  if (known) return known;
  // The sea lies west of the valley, and its lake opens to the south.
  if (r > -3 && r < 15 && c < 0 && c > -5) return 'water';
  if (r >= 12 && r < 14 && c <= 6 && c >= 0) return 'water';
  if (c >= 15 && c <= 18 && r >= -2 && r < 0) return 'water';
  let height = -9;
  for (const [x, y, w, h] of LANDS) height = Math.max(height, 1 - ((c - x) / w) ** 2 - ((r - y) / h) ** 2);
  const edge = Math.min(c - WEST, WEST + COLS - 1 - c, r - NORTH, NORTH + ROWS - 1 - r);
  height += (rough(c * 0.13, r * 0.13, 5) - 0.5) * 1.5 - (edge < 3 ? (3 - edge) * 0.4 : 0);
  if (height < 0.12) return 'water';
  const chain = toChain(c, r) + (noise(c * 0.5, r * 0.5, 9) - 0.5) * 1.6;
  if (chain < 0.95) return 'mountain';
  if (chain < 1.9) return 'hills';
  const warm = (r - NORTH) / ROWS + (rough(c * 0.1, r * 0.1, 21) - 0.5) * 0.2;
  const wet = rough(c * 0.15, r * 0.15, 33);
  if (warm < 0.2) return wet > 0.55 && warm > 0.13 ? 'forest' : 'tundra';
  if (warm > 0.68 && wet < 0.5) return 'desert';
  if (wet > 0.56) return 'forest';
  if (wet > 0.525 && height < 0.4) return 'wetland';
  if (noise(c * 0.6, r * 0.6, 40) > 0.86) return 'hills';
  return 'plains';
}

export const CELLS: Cell[] = [];
for (let r = NORTH; r < NORTH + ROWS; r++) for (let c = WEST; c < WEST + COLS; c++) {
  const [x, y] = centre(c, r);
  CELLS.push({ i: CELLS.length, c, r, x, y, t: terrainAt(c, r), nb: [], coast: false });
}
for (const h of CELLS) h.nb = NEXT[(h.r & 1) as 0 | 1].map(([dc, dr]) => idAt(h.c + dc, h.r + dr));
// Single regions of sea or land in the middle of the other look like mistakes.
for (const h of CELLS) {
  if (inValley(h.c, h.r)) continue;
  const same = h.nb.filter((n) => n >= 0 && (CELLS[n]!.t === 'water') === (h.t === 'water')).length;
  if (same === 0) h.t = h.t === 'water' ? 'plains' : 'water';
}
for (const h of CELLS) h.coast = h.t !== 'water' && h.nb.some((n) => n >= 0 && CELLS[n]!.t === 'water');
export const at = (c: number, r: number): Cell => CELLS[idAt(c, r)]!;
export const LAND_COUNT = CELLS.filter((h) => h.t !== 'water').length;

/** Cheapest ways over the map from some starting cells. */
export function spread(from: [number, number][], cost: (h: Cell, before: Cell) => number, limit = 1e9, goal = -1) {
  const far = new Float64Array(CELLS.length).fill(Infinity), back = new Int32Array(CELLS.length).fill(-1), first = new Int32Array(CELLS.length).fill(-1);
  const line: number[][] = [];
  const add = (i: number, d: number): void => void (line[Math.max(0, Math.round(d * 10))] ??= []).push(i);
  from.forEach(([i, d], k) => { if (d < far[i]!) { far[i] = d; first[i] = k; add(i, d); } });
  for (let b = 0; b < line.length; b++) for (const i of line[b] ?? []) {
    if (Math.max(0, Math.round(far[i]! * 10)) !== b) continue;
    if (i === goal) return { far, back, first };
    for (const n of CELLS[i]!.nb) {
      if (n < 0) continue;
      const d = far[i]! + Math.max(0.11, cost(CELLS[n]!, CELLS[i]!));
      if (d < far[n]! - 1e-9 && d <= limit) { far[n] = d; back[n] = i; first[n] = first[i]!; add(n, d); }
    }
  }
  return { far, back, first };
}

/** Rivers run from the mountains to the sea and join on the way. The valley keeps its own. */
export interface River { points: Spot[]; line: Spot[]; width: number }
export const RIVERS: River[] = [];
const curve = (p: Spot[]): Spot[] => {
  const out: Spot[] = [p[0]!];
  for (let i = 1; i < p.length; i++) {
    const [px, py] = p[i - 1]!, [x, y] = p[i]!, from = out[out.length - 1]!, to: Spot = [(px + x) / 2, (py + y) / 2];
    for (let k = 1; k <= 5; k++) { const u = k / 5, v = 1 - u; out.push([v * v * from[0] + 2 * u * v * px + u * u * to[0], v * v * from[1] + 2 * u * v * py + u * u * to[1]]); }
  }
  return [...out, p[p.length - 1]!];
};
const home = campMap().river.map(({ col, row }) => centre(col, row));
home[4] = [home[4]![0] - 18, home[4]![1] + 10];
RIVERS.push({ points: home, line: curve(home), width: 12 });
{
  const sea = spread(CELLS.filter((h) => h.t === 'water').map((h) => [h.i, 0]), (h) => 1 + noise(h.c * 0.7, h.r * 0.7, 71) * 1.6 + (h.t === 'mountain' ? 5 : h.t === 'hills' ? 1.5 : 0));
  const used = new Set<number>(), springs: Cell[] = [];
  const high = CELLS.filter((h) => (h.t === 'mountain' || h.t === 'hills') && sea.far[h.i]! > 5 && !inValley(h.c, h.r)).sort((a, b) => sea.far[b.i]! - sea.far[a.i]! || a.i - b.i);
  for (const h of high) {
    if (springs.some((s) => steps(s, h) < 6)) continue;
    const way: number[] = [h.i];
    while (sea.back[way[way.length - 1]!]! >= 0) { way.push(sea.back[way[way.length - 1]!]!); if (used.has(way[way.length - 1]!)) break; }
    if (way.length < 5 || way.some((i) => inValley(CELLS[i]!.c, CELLS[i]!.r))) continue;
    springs.push(h); way.forEach((i) => used.add(i));
    const points = way.map((i, k): Spot => { const g = CELLS[i]!, rd = random(i * 13 + 5), j = k === way.length - 1 || k === 0 ? 0 : 26; return [g.x + (rd() - 0.5) * j, g.y + (rd() - 0.5) * j]; });
    // A joining river ends at the very point where the other one passes.
    const joined = RIVERS.flatMap((v) => v.line), last = points[points.length - 1]!;
    if (CELLS[way[way.length - 1]!]!.t !== 'water' && joined.length) points[points.length - 1] = joined.reduce((a, b) => (Math.hypot(b[0] - last[0], b[1] - last[1]) < Math.hypot(a[0] - last[0], a[1] - last[1]) ? b : a));
    RIVERS.push({ points, line: curve(points), width: Math.min(12, 6 + way.length * 0.5) });
  }
}
const nearRiver = new Map<number, Spot[]>();
const spotCell = (x: number, y: number): number => { const r = Math.round(y / (1.5 * R)); return idAt(Math.round(x / WIDE - 0.5 * (r & 1)), r); };
RIVERS.forEach(({ line }) => { for (let i = 1; i < line.length; i++) for (let k = 0; k < 4; k++) {
  const p: Spot = [line[i - 1]![0] + ((line[i]![0] - line[i - 1]![0]) * k) / 4, line[i - 1]![1] + ((line[i]![1] - line[i - 1]![1]) * k) / 4], id = spotCell(...p);
  if (id >= 0) nearRiver.set(id, [...(nearRiver.get(id) ?? []), p]);
} });
export const hasRiver = (i: number): boolean => nearRiver.has(i);
/** How far a point is from the nearest river, up to about one region away. */
export function toRiver(x: number, y: number): number {
  const id = spotCell(x, y); if (id < 0) return 99;
  let best = 99;
  for (const n of [id, ...CELLS[id]!.nb]) for (const [a, b] of nearRiver.get(n) ?? []) best = Math.min(best, Math.hypot(a - x, b - y));
  return best;
}
/** The nearest point of a river. */
export function riverPoint(x: number, y: number): Spot | undefined {
  const id = spotCell(x, y); let best = 1e9, out: Spot | undefined;
  for (const n of id < 0 ? [] : [id, ...CELLS[id]!.nb]) for (const p of nearRiver.get(n) ?? []) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < best) { best = d; out = p; } }
  return out;
}
