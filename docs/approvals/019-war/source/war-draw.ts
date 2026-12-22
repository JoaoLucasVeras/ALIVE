import { THEMES, type ThemeName } from '../../../../game/apps/client/src/theme.ts';
import { civColours, put } from '../../011-larger-world/source/art.ts';
import { CELLS, corner, R, random, type Spot, spread, toRiver } from '../../011-larger-world/source/land.ts';
import { outline, trace } from '../../011-larger-world/source/town.ts';
import { fightersOf, holdOf, RULES, type War } from './model.ts';
import { putWar } from './war-art.ts';

/** How a war looks on the map. Everything here is a proposal and comes from the state of the war alone. */
interface Item { y: number; draw: () => void }
const mix = (a: number, b: number, u: number): number => a + (b - a) * u;
const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
const rough = { plains: 1, forest: 1.3, hills: 1.5, mountain: 3.2, water: 9, wetland: 1.3, desert: 1.25, tundra: 1.5 };
/** People drawn for a number of fighters: one for every four, from 3 to 18. */
const drawn = (n: number): number => Math.round(clamp(n / 4, 3, 18));

const ways = new Map<string, Spot[]>();
/** The way to a fight goes over their own land, never through the other people's. */
function way(w: War, civ: number, from: number, to: number): Spot[] {
  const shut = (i: number): boolean => i !== to && w.owner[i] === 1 - civ && !w.contested.includes(i);
  const key = `${from} ${to} ${w.day < RULES.gather || w.end ? w.places.map((p) => p.civ).join('') : w.day}`, old = ways.get(key);
  if (old) return old;
  const found = spread([[to, 0]], (h) => rough[h.t] + (shut(h.i) ? 40 : 0), 1e9, from), line: Spot[] = [];
  for (let i = from; i >= 0; i = found.back[i]!) line.push([CELLS[i]!.x, CELLS[i]!.y]);
  ways.set(key, line);
  return line;
}
function along(line: Spot[], u: number): Spot {
  if (line.length < 2) return line[0]!;
  const at = clamp(u) * (line.length - 1), i = Math.min(line.length - 2, Math.floor(at)), a = line[i]!, b = line[i + 1]!;
  return [mix(a[0], b[0], at - i), mix(a[1], b[1], at - i)];
}
function evenly(loop: Spot[], count: number): Spot[] {
  const sizes = loop.map((a, i) => { const b = loop[(i + 1) % loop.length]!; return Math.hypot(b[0] - a[0], b[1] - a[1]); }), step = sizes.reduce((a, b) => a + b, 0) / count, out: Spot[] = [];
  let left = 0;
  loop.forEach((a, i) => { const b = loop[(i + 1) % loop.length]!; for (; left < sizes[i]! && out.length < count; left += step) out.push([mix(a[0], b[0], left / sizes[i]!), mix(a[1], b[1], left / sizes[i]!)]); left -= sizes[i]!; });
  return out;
}
/** The region of the side that pushes forward, next to where the fight is. */
export function campOf(w: War): number {
  const { fight } = w, me = w.sides[w.ahead].civ;
  if (!fight) return -1;
  const near = CELLS[fight.cell]!.nb.filter((n) => n >= 0 && w.owner[n] === me && CELLS[n]!.t !== 'water');
  const home = CELLS[w.places.find((p) => p.civ === me)!.span[0]!]!;
  const free = near.filter((n) => !w.places.some((p) => p.span.includes(n)));
  return (free.length ? free : near).sort((a, b) => Math.hypot(CELLS[a]!.x - home.x, CELLS[a]!.y - home.y) - Math.hypot(CELLS[b]!.x - home.x, CELLS[b]!.y - home.y) || a - b)[0] ?? fight.cell;
}
export interface Show { war: War; started: boolean; /** Seconds, for movement. */ time: number; moving: boolean; theme: ThemeName; z: number; /** How far the days have run since the last whole one. */ part: number; /** The last fight, for people going home. */ from?: { camp: number; cell: number } }

export function drawWar(c: CanvasRenderingContext2D, px: number, s: Show): void {
  const { war: w, time, z, theme } = s, t = THEMES[theme], inks = civColours(theme), { fight } = w;
  const near = z > 0.55, items: Item[] = [];
  const add = (y: number, draw: () => void): void => void items.push({ y, draw });
  const stride = (k: number, on = true): number => (on && s.moving ? Math.round(Math.abs(Math.sin(time * 6 + k)) * 5) : 0);
  const fire = (x: number, y: number): void => add(y, () => {
    const flicker = 1 + Math.sin(time * 9 + x) * 0.12;
    put(c, 'fireGlow', x, y - 2, 0.7, px); put(c, 'firewood', x, y - 5, 0.8, px); put(c, 'flame', x, y - 1, 0.8, px, (5 + 8 * flicker) / 13);
  });
  const smoke = (x: number, y: number, k: number, dark: string, size = 1): void => add(y + 60, () => {
    for (let i = 0; i < 5; i++) {
      const u = (time * 0.16 + i / 5 + k * 0.37) % 1;
      c.fillStyle = `rgba(${dark},${0.4 * (1 - u)})`;
      c.beginPath(); c.arc(x + u * 16 * size + Math.sin(u * 5 + k) * 3, y - u * 52 * size, (3 + u * 10) * size, 0, 6.283); c.fill();
    }
  });
  const stripes = (cells: number[], a: string, b: string, alpha: number): void => {
    c.save();
    c.beginPath();
    for (const i of cells) for (let k = 0; k < 7; k++) { const p = corner(CELLS[i]!.x, CELLS[i]!.y, k % 6); if (k) c.lineTo(...p); else c.moveTo(...p); }
    c.clip();
    c.globalAlpha = alpha; c.lineWidth = 6; c.lineCap = 'butt';
    for (const i of cells) { const h = CELLS[i]!, off = (((h.x - h.y) % 28) + 28) % 28; for (let k = -R * 3; k < R * 3; k += 14) { c.strokeStyle = (k / 14) % 2 === 0 ? a : b; c.beginPath(); c.moveTo(h.x + k - off, h.y - R); c.lineTo(h.x + k - off + R * 2, h.y + R); c.stroke(); } }
    c.restore();
  };
  const line = (cells: number[], ink: string, wide: number, dash: number[], alpha = 1, inset = 5): void => {
    if (!cells.length) return;
    c.save(); c.globalAlpha = alpha; c.strokeStyle = ink; c.lineWidth = wide; c.lineJoin = 'round'; c.setLineDash(dash); c.stroke(trace(outline(cells, inset, 1))); c.restore();
  };

  // Land both claim keeps its stripes from mockup 0.2.
  const both = w.contested.filter((i) => !fight || (i !== fight.cell && !w.places.some((p) => p.id === fight.place && p.span.includes(i))));
  if (!w.end && s.started && both.length) stripes(both, inks[0]!, inks[1]!, near ? 0.22 : 0.45);
  // What the war is about, until it is won.
  if (!w.end && s.started && w.goal === 'land') line(w.wanted.filter((i) => w.owner[i] !== w.sides[0].civ || w.contested.includes(i)), inks[w.sides[0].civ]!, Math.max(3, 2.2 / z), [10 / Math.min(1, z), 7 / Math.min(1, z)]);

  // Places taken less than a year ago are restless: their old colour still runs around them.
  for (const p of w.places) if (p.restless && near) {
    line(p.span, inks[p.from]!, 3.4, [4, 9], 0.35 + (0.65 * p.restless) / RULES.restless, -3);
    const h = CELLS[p.span[0]!]!;
    if (p.restless > RULES.restless / 2) smoke(h.x + 22, h.y - 14, p.id, '110,104,98', 0.7);
  }
  // A people that has sworn loyalty keeps its land, under the stripes of mockup 0.2.
  if (w.end?.terms.loyal) {
    const other = 1 - w.end.winner;
    stripes(w.owner.flatMap((o, i) => (o === other ? [i] : [])), inks[w.end.winner]!, 'rgba(0,0,0,0)', z < 0.6 ? 0.6 : 0.24);
  }

  // The border between the two, while they are at war.
  if (!w.end && s.started) {
    const [a, b] = [w.sides[0].civ, w.sides[1].civ];
    const edges: [Spot, Spot][] = [];
    w.owner.forEach((o, i) => { if (o === a) CELLS[i]!.nb.forEach((n, e) => { if (n >= 0 && w.owner[n] === b) edges.push([corner(CELLS[i]!.x, CELLS[i]!.y, e), corner(CELLS[i]!.x, CELLS[i]!.y, (e + 1) % 6)]); }); });
    if (near) for (const [p, q] of edges) for (const u of [0.18, 0.5, 0.82]) { const x = mix(p[0], q[0], u), y = mix(p[1], q[1], u); if (toRiver(x, y) > 13) add(y, () => putWar(c, 'stakes', a, x, y, 0.8, px)); }
    else { c.strokeStyle = t.label; c.lineCap = 'round'; c.lineWidth = 3.2 / z; c.setLineDash([0.1, 6.4 / z]); c.beginPath(); for (const [p, q] of edges) { c.moveTo(...p); c.lineTo(...q); } c.stroke(); c.setLineDash([]); }
  }

  /** A group with its banner. `at` gives each one's place; `face` is where they look. */
  const band = (civ: number, n: number, at: (i: number) => Spot, face: number, kind = 'fighter', walk = true, size = 0.8): void => {
    for (let i = 0; i < n; i++) { const [x, y] = at(i); add(y, () => putWar(c, `${kind}:${(i * 3 + civ) % 10}:${stride(i, walk)}`, civ, x, y, size, px, face)); }
  };
  const march = (civ: number, count: number, from: number, to: number, u: number, kind = 'fighter'): void => {
    const path = way(w, civ, from, to), sign = path[path.length - 1]![0] >= path[0]![0] ? 1 : -1, long = path.length - 1 || 1;
    const spot = (i: number): Spot => { const [x, y] = along(path, u - (Math.floor(i / 2) * 0.11) / long); return [x + (i % 2) * 7, y + (i % 2) * 6]; };
    if (u >= 1 || u <= 0) return;
    const [bx, by] = along(path, u + 0.12 / long);
    add(by, () => putWar(c, 'banner', civ, bx, by, 0.72, px));
    band(civ, count, spot, sign, kind);
  };
  const seats = (civ: number, to: number): number[] => w.places.filter((p) => p.civ === civ && !p.restless && !p.span.includes(to)).sort((a, b) => Math.hypot(CELLS[a.span[0]!]!.x - CELLS[to]!.x, CELLS[a.span[0]!]!.y - CELLS[to]!.y) - Math.hypot(CELLS[b.span[0]!]!.x - CELLS[to]!.x, CELLS[b.span[0]!]!.y - CELLS[to]!.y) || a.id - b.id).slice(0, 3).map((p) => p.span[0]!);

  if (fight) {
    const up = w.ahead, down = (1 - up) as 0 | 1, me = w.sides[up].civ, foe = w.sides[down].civ;
    const camp = campOf(w), A = CELLS[camp]!, T = CELLS[fight.cell]!, place = w.places.find((p) => p.id === fight.place), cells = place?.span ?? [fight.cell];
    const gathering = w.day < RULES.gather, day = w.day + s.part, ready = clamp(day / RULES.gather);
    // Never over the houses of a place, so it stays easy to see.
    if (!near || !place) stripes(cells, inks[me]!, inks[foe]!, (near ? 0.26 : 0.5) * (gathering ? ready : 1));
    line(cells, t.label, Math.max(2, 1.6 / z), [6 / Math.min(1, z), 5 / Math.min(1, z)], 0.75, 3);
    if (near) {
      const dx = T.x - A.x, dy = T.y - A.y, long = Math.hypot(dx, dy) || 1, ux = dx / long, uy = dy / long, face = ux >= 0 ? 1 : -1, rd = random(fight.cell + 5);
      const share = fight.tip / holdOf(w, fight), pulse = w.day > RULES.gather && s.moving ? Math.sin(time * 2.4) : 0;
      const nA = drawn(fightersOf(w, up)), nD = drawn(fightersOf(w, down));
      // Tents and a fire where each side gathers.
      const tents = (x: number, y: number, civ: number, some: number): void => {
        for (let k = 0; k < some; k++) { const px0 = x + (k - (some - 1) / 2) * 27, py = y + (k % 2) * 13 - 8; add(py, () => put(c, 'tent', px0, py, 0.72, px)); }
        fire(x + 4, y + 22);
        add(y + 9, () => putWar(c, 'banner', civ, x - 17, y + 9, 0.95, px));
      };
      if (gathering) {
        seats(me, camp).forEach((from, k) => march(me, Math.ceil(nA / 2), from, camp, ready * 1.5 - k * 0.18));
        if (!place) seats(foe, fight.cell).slice(0, 2).forEach((from, k) => march(foe, Math.ceil(nD / 2), from, fight.cell, ready * 1.5 - 0.25 - k * 0.18));
        if (ready > 0.45) tents(A.x - ux * 14, A.y - uy * 10, me, 3);
      } else if (place) {
        // Shut in: tents, fires and screens all around, and those inside behind their walls.
        tents(A.x - ux * 14, A.y - uy * 10, me, 4);
        const ring = outline(place.span, -13, 1)[0]!, posts = evenly(ring, 9 + place.span.length * 3), inward = fight.storm ? 20 + pulse * 6 : 0;
        const cx = place.span.reduce((n, i) => n + CELLS[i]!.x, 0) / place.span.length, cy = place.span.reduce((n, i) => n + CELLS[i]!.y, 0) / place.span.length;
        posts.forEach(([x, y], k) => {
          if (toRiver(x, y) < 14 || CELLS.some((h) => h.t === 'water' && Math.hypot(h.x - x, h.y - y) < R * 0.86)) return;
          const l = Math.hypot(cx - x, cy - y) || 1, ix = (cx - x) / l, iy = (cy - y) / l, turn = ix >= 0 ? 1 : -1;
          add(y + 1, () => putWar(c, 'screen', me, x, y + 1, 0.85, px, turn));
          const pair = k % 2 ? 1 : 2;
          for (let i = 0; i < pair; i++) { const fx = x - ix * 9 + i * 8 + ix * inward, fy = y - iy * 8 + i * 5 + iy * inward; add(fy, () => putWar(c, `${fight.storm ? 'thrust' : 'fighter'}:${(k + i * 4) % 10}:${stride(k + i, fight.storm)}`, me, fx, fy, 0.78, px, turn)); }
          if (k % 4 === 0) { const bx = x - ix * 24, by = y - iy * 20; fire(bx, by); add(by - 6, () => put(c, 'tent', bx + 22, by - 6, 0.62, px)); }
        });
        const wall = evenly(outline(place.span, place.tier > 1 ? 24 : 12, 1)[0]!, Math.min(10, nD));
        band(foe, wall.length, (i) => wall[i]!, 1, fight.storm ? 'thrust' : 'fighter', false, 0.7);
        const fires = Math.min(place.span.length + 1, 1 + Math.floor(Math.max(0, share) * 4));
        for (let k = 0; k < fires; k++) { const h = CELLS[place.span[k % place.span.length]!]!, x = h.x + (rd() - 0.5) * 50, y = h.y + (rd() - 0.5) * 36; smoke(x, y - 6, k, '88,80,76', 1.15); if (share > 0.3) add(y + 40, () => put(c, 'flame', x, y, 1, px, 0.9 + Math.sin(time * 8 + k) * 0.15)); }
      } else {
        // In the open: two lines face each other, and the place where they meet moves with the fight.
        tents(A.x - ux * 20, A.y - uy * 16, me, 3);
        tents(T.x + ux * 34, T.y + uy * 26, foe, 2);
        const m = 0.6 + clamp(share, -1, 1) * 0.3, mx = A.x + dx * m, my = A.y + dy * m;
        const row = (n: number, back: number) => (i: number): Spot => { const wide = Math.ceil(n / 2), k = i % wide, r = Math.floor(i / wide), off = (k - (wide - 1) / 2) * 11, b = back * (10 + r * 11 - Math.max(0, pulse) * 3 * (i % 3 ? 1 : 0)); return [mx + ux * b - uy * off + Math.sin(i * 7) * 2, my + uy * b + ux * off * 0.9 + Math.cos(i * 5) * 2]; };
        band(me, nA, row(nA, -1), face, 'thrust', false);
        band(foe, nD, row(nD, 1), -face, 'thrust', false);
        add(my + 30, () => { for (let k = 0; k < 6; k++) { const u = (time * 0.4 + k / 6) % 1; c.fillStyle = `rgba(214,196,152,${0.4 * (1 - u)})`; c.beginPath(); c.ellipse(mx - uy * (k - 2.5) * 13, my + ux * (k - 2.5) * 11 + 5 - u * 9, 4 + u * 7, 3 + u * 4, 0, 0, 6.283); c.fill(); } });
      }
    }
    items.sort((a, b) => a.y - b.y).forEach((i) => i.draw());
    // The mark and the meter: how close this fight is to being decided. Same bar as for contested land.
    const share = clamp(0.5 + fight.tip / holdOf(w, fight) / 2), k = near ? 1.15 : 1 / z / 1.05, top = Math.min(...cells.map((i) => CELLS[i]!.y)), mid = cells.reduce((n, i) => n + CELLS[i]!.x, 0) / cells.length;
    const x = near ? mid : T.x, y = near ? top - R - 6 : top - 34 / z;
    putWar(c, 'war', me, x, y, near ? 1 : 0.95 / z, px);
    if (!gathering) {
      const wide = 58 * k, high = 8 * k, by = y + 16 * (near ? 1 : 0.9 / z);
      c.fillStyle = t.labelHalo; c.fillRect(x - wide / 2 - k, by - k, wide + 2 * k, high + 2 * k);
      c.fillStyle = inks[me]!; c.fillRect(x - wide / 2, by, wide * share, high);
      c.fillStyle = inks[foe]!; c.fillRect(x - wide / 2 + wide * share, by, wide * (1 - share), high);
      c.fillStyle = t.label; c.fillRect(x - 0.6 * k, by - 2 * k, 1.2 * k, high + 4 * k);
    }
    return;
  }
  if (w.end && s.from && near) {
    const { camp, cell } = s.from, A = CELLS[camp]!, T = CELLS[cell]!, at = w.places.some((p) => p.span.includes(cell)) ? 0 : 0.5, x = A.x + (T.x - A.x) * at, y = A.y + (T.y - A.y) * at, first = w.sides[0].civ;
    if (w.end.by === 'raid') {
      const home = seats(first, camp)[0];
      if (home !== undefined) march(first, drawn(fightersOf(w, 0)), cell, home, ((time * 0.09) % 1.1) + 0.02, w.loot ? 'carrier' : 'fighter');
    } else if (w.end.by !== 'gone') {
      // Peace: both banners and a white flag around one fire.
      fire(x, y + 8);
      add(y - 12, () => putWar(c, 'whiteFlag', 0, x - 2, y - 12, 1, px));
      for (const [k, side] of [-1, 1].entries()) {
        const civ = k ? 1 - first : first;
        add(y - 2, () => putWar(c, 'banner', civ, x + side * 34 - 5, y - 2, 0.95, px));
        for (let i = 0; i < 4; i++) { const fx = x + side * (17 + (i % 2) * 11), fy = y - 4 + i * 8; add(fy, () => put(c, `person:${(i * 2 + k * 5) % 10}:0`, fx, fy, 0.8, px)); }
      }
    }
  }
  items.sort((a, b) => a.y - b.y).forEach((i) => i.draw());
}
