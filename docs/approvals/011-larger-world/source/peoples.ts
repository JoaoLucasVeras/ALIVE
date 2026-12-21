import { at, CELLS, type Cell, hasRiver, noise, random, spread, steps } from './land.ts';

/** Sample peoples and places. Nothing here is a game rule. */
export const STAGES = ['Band', 'Tribe', 'Chiefdom', 'Kingdom', 'Empire'] as const;
export type Tier = 0 | 1 | 2 | 3;
export const TIERS = ['Camp', 'Village', 'Town', 'City'] as const;

export interface Civ { name: string; home: [number, number]; stages: [number, number, number, number, number]; heads: string[]; tails: string[]; fixed: string[] }
export const CIVS: Civ[] = [
  { name: 'Ashvale', home: [5, 6], stages: [0, 1, 2, 3, 4], fixed: ['Ashvale', 'Oakridge', 'Stonegate', 'Riverbend', 'Embervale'], heads: ['Fen', 'Hearth', 'Dawn', 'Willow', 'Fox', 'Wind', 'Amber', 'Elder', 'Alder', 'Reed'], tails: ['wood', 'mere', 'watch', 'ford', 'stead', 'field'] },
  { name: 'Korran', home: [12, 6], stages: [0, 1, 2, 2, 2], fixed: ['Korr Hold'], heads: ['Korr', 'Dur', 'Garr', 'Brak', 'Thar', 'Morr'], tails: ['ak', 'grund', 'hold', 'en', 'mark'] },
  { name: 'Sunhold', home: [29, 21], stages: [0, 1, 2, 3, 3], fixed: ['Sunhold'], heads: ['Sol', 'Mira', 'Tala', 'Cas', 'Ora', 'Leth'], tails: ['ra', 'mar', 'dune', 'sa', 'vel', 'nor'] },
  { name: 'Veyra', home: [31, -4], stages: [0, 1, 1, 2, 3], fixed: ['Veyra'], heads: ['Vey', 'Ils', 'Nor', 'Sil', 'Eir', 'Fjal'], tails: ['ra', 'holm', 'vik', 'na', 'dal', 'eth'] },
  { name: 'Ostrin', home: [56, -8], stages: [0, 1, 2, 3, 4], fixed: ['Ostrin'], heads: ['Ost', 'Var', 'Zel', 'Pav', 'Rusk', 'Tir'], tails: ['rin', 'ova', 'grad', 'ek', 'ny', 'an'] },
  { name: 'Halmar', home: [50, 30], stages: [0, 0, 1, 2, 2], fixed: ['Halmar'], heads: ['Hal', 'Bel', 'Rom', 'Nav', 'Quen', 'Ist'], tails: ['mar', 'ona', 'esh', 'ir', 'oth', 'une'] },
  { name: 'Reed People', home: [-15, 25], stages: [0, 0, 1, 1, 1], fixed: ['Reedmoor'], heads: ['Reed', 'Marsh', 'Heron', 'Mist'], tails: ['moor', 'nest', 'pool', 'lea'] },
];
const OWN: Record<string, [number, number]> = { Oakridge: [3, 3], Stonegate: [8, 3], Riverbend: [8, 9] };
const OWNED = Object.values(OWN).map(([c, r]) => at(c, r));
/** Who stands in which row of the list at each stage: the biggest places first. */
const COUNT = [1, 3, 6, 14, 34];
function tierOf(stage: number, rank: number): Tier {
  if (stage === 0) return 0;
  if (stage === 1) return rank === 0 ? 1 : 0;
  if (stage === 2) return rank === 0 ? 2 : rank < 3 ? 1 : 0;
  if (stage === 3) return rank === 0 ? 3 : rank < 4 ? 2 : rank < 9 ? 1 : 0;
  return rank < 4 ? 3 : rank < 11 ? 2 : rank < 23 ? 1 : 0;
}
const SPAN = { small: [1, 2, 3, 5], capital: [1, 2, 3, 5, 7] };

export interface Place { id: number; civ: number; rank: number; name: string; cell: Cell; grow: number[]; link?: number[] }
export interface Town { place: Place; tier: Tier; span: number[]; people: number; capital: boolean; stage: number }

const rough = { plains: 1, forest: 1.3, hills: 1.5, mountain: 3.2, water: 2, wetland: 1.3, desert: 1.25, tundra: 1.5 };
export const PLACES: Place[] = [];
{
  const travel = CIVS.map((v) => spread([[at(...v.home).i, 0]], (h) => (h.t === 'water' ? 1.5 : rough[h.t])).far);
  const same = CIVS.map((v) => spread([[at(...v.home).i, 0]], (h) => (h.t === 'water' ? 1e6 : 1), 1e5).far);
  const good = (h: Cell): number => (h.t === 'plains' ? 0 : h.t === 'wetland' || h.t === 'desert' ? 1.2 : h.t === 'forest' ? 1.6 : h.t === 'hills' ? 2 : 3) - (hasRiver(h.i) ? 2 : 0) - (h.coast ? 1 : 0) + noise(h.c * 1.3, h.r * 1.3, 77) * 2;
  const free = CELLS.filter((h) => h.t !== 'water' && h.t !== 'mountain');
  const most = CIVS.map((v) => COUNT[Math.max(...v.stages)]!);
  const names = CIVS.map((v, k) => { const all = v.heads.flatMap((a) => v.tails.map((b) => a + b)).filter((n) => !v.fixed.includes(n)), rd = random(k * 97 + 11);
    return [...v.fixed, ...all.map((n) => [rd(), n] as const).sort((a, b) => a[0] - b[0]).map(([, n]) => n)]; });
  for (let rank = 0; rank < 34; rank++) for (let k = 0; k < CIVS.length; k++) {
    if (rank >= most[k]!) continue;
    const name = names[k]![rank]!, fixed = rank === 0 ? CIVS[k]!.home : k === 0 ? OWN[name] : undefined;
    let cell = fixed && at(...fixed), best = 1e9;
    if (!cell) for (const h of free) {
      const away = travel[k]![h.i]!;
      if (rank < 14 && same[k]![h.i]! > 1e4) continue;
      const score = away + good(h) * 1.5;
      if (score >= best || PLACES.some((p) => steps(p.cell, h) < (p.rank === 0 ? 5 : 4)) || (rank < 3 && OWNED.some((o) => steps(o, h) < 5)) || CIVS.some((v, o) => o !== k && travel[o]![h.i]! < away * 0.9)) continue;
      best = score; cell = h;
    }
    if (cell) PLACES.push({ id: PLACES.length, civ: k, rank, name, cell, grow: [cell.i] });
  }
  const taken = new Set(PLACES.map((p) => p.cell.i));
  const ours: [number, number][] = [[5, 6], [5, 5], [6, 6], [4, 6], [5, 7], [6, 7], [4, 5]];
  for (const p of PLACES) {
    if (p.civ === 0 && p.rank === 0) { p.grow = ours.map(([c, r]) => at(c, r).i); p.grow.forEach((i) => taken.add(i)); continue; }
    while (p.grow.length < (p.rank === 0 ? 7 : 5)) {
      let next = -1, best = 1e9;
      for (const n of new Set(p.grow.flatMap((i) => CELLS[i]!.nb))) {
        const h = CELLS[n]; if (!h || taken.has(n) || h.t === 'water' || h.t === 'mountain') continue;
        const touch = h.nb.filter((m) => p.grow.includes(m)).length;
        const score = good(h) + steps(h, p.cell) * 2.5 - touch * 1.5; if (score < best) { best = score; next = n; }
      }
      if (next < 0) break; p.grow.push(next); taken.add(next);
    }
  }
  // Each place is joined to the nearest one founded before it.
  for (const p of PLACES) {
    const older = PLACES.filter((o) => o.civ === p.civ && o.rank < p.rank).sort((a, b) => steps(a.cell, p.cell) - steps(b.cell, p.cell) || a.id - b.id)[0];
    if (!older) continue;
    const way = spread([[p.cell.i, 0]], (h, b) => (h.t === 'water' ? (b.t === 'water' ? 0.8 : 6) : rough[h.t] * (hasRiver(h.i) ? 1.2 : 1)), 1e9, older.cell.i);
    const link: number[] = []; for (let i = older.cell.i; i >= 0; i = way.back[i]!) link.push(i);
    p.link = link;
  }
}

export interface World {
  towns: Town[]; owner: Int16Array; province: Int16Array; contested: Set<number>; fog: Uint8Array; held: number[]; people: number[]; stageOf: number[];
}
const REACH = [1.3, 2.5, 3.9, 5.4];
const FOLK = [[8, 20], [48, 110], [150, 330], [410, 720]] as const;
const HOME_FOLK = [10, 62, 174, 465, 930];
export function worldAt(stage: number): World {
  const stageOf = CIVS.map((v) => v.stages[stage]!);
  const towns: Town[] = PLACES.filter((p) => p.rank < COUNT[stageOf[p.civ]!]!).map((place) => {
    const own = stageOf[place.civ]!, tier = tierOf(own, place.rank), capital = place.rank === 0;
    const size = capital ? SPAN.capital[own]! : tier === 1 && place.id % 3 ? 1 : SPAN.small[tier]!;
    const [low, high] = FOLK[tier], people = place.civ === 0 && capital ? HOME_FOLK[stage]! : Math.round(low + noise(place.id * 3.7, own * 5.3, 61) * (high - low));
    return { place, tier, capital, people, stage: own, span: place.grow.slice(0, size) };
  });
  const owner = new Int16Array(CELLS.length).fill(-1), province = new Int16Array(CELLS.length).fill(-1), contested = new Set<number>();
  const near = CIVS.map((_, k) => {
    const from = towns.filter((t) => t.place.civ === k && t.stage > 0).flatMap((t) => t.span.map((i): [number, number] => [i, 8 - REACH[t.tier]! * (t.stage > 3 ? 1.5 : t.stage > 2 || (stage === 4 && k === 1) ? 1.25 : 1) - (stage === 4 && k === 1 ? 1.6 : 0)]));
    return from.length ? spread(from, (h) => (h.t === 'water' ? 1e6 : rough[h.t]), 8).far : new Float64Array(CELLS.length).fill(Infinity);
  });
  for (const h of CELLS) {
    if (h.t === 'water') continue;
    let best = Infinity, second = Infinity, who = -1, then = -1;
    near.forEach((far, k) => { const d = far[h.i]!; if (d < best) { second = best; then = who; best = d; who = k; } else if (d < second) { second = d; then = k; } });
    owner[h.i] = who;
    if (stage >= 2 && stage < 4 && second < 8 && Math.min(who, then) === 0 && Math.max(who, then) === 1 && second - best < 0.7) contested.add(h.i);
  }
  for (const t of towns) for (const i of t.span) { owner[i] = t.place.civ; contested.delete(i); }
  // A piece of land without a town of its own goes to whoever is around it.
  const reached = new Set<number>();
  const line = towns.flatMap((t) => t.span);
  line.forEach((i) => reached.add(i));
  for (const i of line) for (const n of CELLS[i]!.nb) if (n >= 0 && owner[n]! >= 0 && owner[n] === owner[i] && !reached.has(n)) { reached.add(n); line.push(n); }
  for (const h of CELLS) if (owner[h.i]! >= 0 && !reached.has(h.i)) { owner[h.i] = -1; contested.delete(h.i); }
  // Small gaps inside a country belong to it.
  for (let k = 0; k < 3; k++) for (const h of CELLS) if (h.t !== 'water' && owner[h.i]! < 0) {
    const count = new Map<number, number>(); for (const n of h.nb) if (n >= 0 && owner[n]! >= 0) count.set(owner[n]!, (count.get(owner[n]!) ?? 0) + 1);
    for (const [who, n] of count) if (n >= 4 && stageOf[who]! >= 2) owner[h.i] = who;
  }
  CIVS.forEach((_, k) => { if (stageOf[k] !== 4) return;
    const seats = towns.filter((t) => t.place.civ === k && t.tier === 3), far = spread(seats.flatMap((t) => t.span.map((i): [number, number] => [i, 0])), (h) => (h.t === 'water' ? 1.5 : rough[h.t]));
    const seatOf = seats.flatMap((t) => t.span.map(() => t.place.id));
    for (const h of CELLS) if (owner[h.i] === k) province[h.i] = seatOf[far.first[h.i]!]!; });
  const mine = CELLS.filter((h) => owner[h.i] === 0 || (stage === 4 && owner[h.i] === 1)), clear = [3, 5, 9, 16, 34][stage]!;
  const seen = spread(mine.map((h) => [h.i, 0]), () => 1).far, fog = new Uint8Array(CELLS.length);
  for (const h of CELLS) fog[h.i] = seen[h.i]! > clear + 1.01 + (stage > 0 ? noise(h.c * 0.4, h.r * 0.4, 55) * 3 : 0) ? 2 : seen[h.i]! > clear + 0.01 ? 1 : 0;
  const held = CIVS.map((_, k) => owner.reduce((n, o) => n + (o === k ? 1 : 0), 0));
  const people = CIVS.map((_, k) => towns.reduce((n, t) => n + (t.place.civ === k ? t.people : 0), 0));
  return { towns, owner, province, contested, fog, held, people, stageOf };
}
