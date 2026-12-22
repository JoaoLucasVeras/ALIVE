/**
 * War that is decided, not fought, as proposed in docs/WAR_DESIGN.md. Whole numbers only. Luck comes from
 * a seed, and ties go to the lower number, so the same start and choices always give the same war.
 */
export type Push = 0 | 1 | 2;
export type Goal = 'raid' | 'land' | 'place' | 'loyal' | 'all';
export type Terrain = 'plains' | 'forest' | 'hills' | 'mountain' | 'water' | 'wetland' | 'desert' | 'tundra';
export const RULES = {
  /** Fighters in every hundred people: careful, steady, all-out. */
  share: [5, 10, 20],
  /** Work done with each kind of tools, and so also how well people fight. In hundredths. */
  tools: { none: 100, flint: 125, bronze: 150, iron: 180, steel: 210 },
  /** Days between declaring and the first clash, and between clashes. */
  gather: 15, clash: 5, year: 60,
  /** Percent the defender gains from the ground, and from the size of a place. */
  ground: { plains: 100, desert: 100, tundra: 100, wetland: 110, forest: 110, hills: 125, mountain: 150, water: 100 } as Record<Terrain, number>,
  walls: [100, 125, 150, 200],
  /** After this many days shut in, a place's walls count a tenth less every clash. */
  stores: 30,
  /** How far a fight has to tip before land or a camp, village, town or city changes hands. */
  hold: { land: 40, place: [60, 80, 120, 200] },
  /** The most one clash can tip it. Storming doubles it, and the attacker's losses. */
  swing: 60,
  /** People lost in a clash: this many for every hundred of the other side's strength. */
  loss: 3,
  /** Supplies: free regions from the nearest village, then percent lost for each more, and the least left. */
  near: 4, far: 10, least: 40,
  luck: 10, warChief: 110,
  morale: { cause: 100, none: 80, tired: [0.5, 1, 2], won: 2, lost: 2, land: 2, place: [5, 10, 15, 20] },
  points: { clash: 1, land: 3, place: [5, 10, 25, 40], tribute: 15, goods: 5 },
  /** Food each fighter can carry home from a raid, and the most there is for each person who lives there, or on open land. */
  loot: 5, lootHome: 10, lootLand: 100,
  /** A people asks for peace below this morale, or when it is this many percent weaker or worse. */
  weary: 50, weak: 80,
  truce: 120, restless: 60, counter: 5, landGoal: 5,
} as const;

export interface Land { t: Terrain; nb: number[] }
export interface Place { id: number; civ: number; from: number; tier: 0 | 1 | 2 | 3; /** Thousandths of a person. */ folk: number; span: number[]; restless: number; /** Its land, which came with it. */ took?: number[] }
export interface Side { civ: number; push: Push; tools: keyof typeof RULES.tools; warChief: boolean; /** In tenths. */ morale: number; dead: number; won: number }
export interface Fight { cell: number; place?: number; tip: number; days: number; storm: boolean }
export type Ending = { by: 'peace' | 'gone' | 'raid' | 'tired'; winner: number; terms: Terms };
export interface Terms { keep: boolean; tribute: boolean; loyal: boolean }
export interface War {
  day: number; seed: number;
  owner: number[]; before: number[]; contested: number[];
  places: Place[];
  /** The one who declared comes first. */
  sides: [Side, Side];
  goal: Goal; aim: number; wanted: number[]; reached: boolean;
  /** Which side is pushing forward now, and where. */
  ahead: 0 | 1; fight?: Fight; loot: number; end?: Ending;
  last?: { a: number; d: number; lossA: number; lossD: number };
}
export interface World { land: Land[] }

const clamp = (n: number, a: number, b: number): number => Math.max(a, Math.min(b, n));
export const folkOf = (p: Place): number => Math.floor(p.folk / 1000);
export const total = (w: War, civ: number): number => w.places.reduce((n, p) => n + (p.civ === civ ? folkOf(p) : 0), 0);
/** Places taken less than a year ago send nobody. */
export const fightersOf = (w: War, s: 0 | 1): number => Math.floor((w.places.reduce((n, p) => n + (p.civ === w.sides[s].civ && !p.restless ? folkOf(p) : 0), 0) * RULES.share[w.sides[s].push]!) / 100);
export const holdOf = (w: War, f: Fight): number => (f.place === undefined ? RULES.hold.land : RULES.hold.place[w.places.find((p) => p.id === f.place)!.tier]!);
/** A number from 0 to 1023 that depends only on the seed and the day. */
function roll(seed: number, day: number): number {
  let h = (Math.imul(seed, 374761393) + Math.imul(day, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) % 1024;
}
/** Regions from the nearest of some places, over land. */
export function distance(world: World, from: number[], pass: (i: number) => boolean): Int32Array {
  const far = new Int32Array(world.land.length).fill(-1), line = [...from].sort((a, b) => a - b);
  for (const i of line) far[i] = 0;
  for (const i of line) for (const n of world.land[i]!.nb) if (n >= 0 && far[n]! < 0 && world.land[n]!.t !== 'water' && pass(n)) { far[n] = far[i]! + 1; line.push(n); }
  return far;
}
const placeAt = (w: War, cell: number): Place | undefined => w.places.find((p) => p.span.includes(cell));
/** The land that belongs to a place: everything of its people that is nearer to it than to their other places. */
export function landOf(world: World, w: War, place: Place): number[] {
  const own = w.places.filter((p) => p.civ === place.civ).sort((a, b) => a.id - b.id);
  const far = own.map((p) => distance(world, p.span, (i) => w.owner[i] === place.civ)), k = own.indexOf(place), out: number[] = [];
  w.owner.forEach((o, i) => { if (o !== place.civ) return; const d = far[k]![i]!; if (d >= 0 && far.every((f, j) => f[i]! < 0 || f[i]! > d || (f[i] === d && j >= k))) out.push(i); });
  return out;
}

/** Distances over the whole land depend only on where they are measured from, so each is worked out once. */
const known = new Map<string, Int32Array>();
function reach(world: World, from: number[]): Int32Array {
  const key = from.join();
  let far = known.get(key);
  if (!far) known.set(key, (far = distance(world, from, () => true)));
  return far;
}
/** Percent of strength left so far from the nearest village or larger place. */
export function supply(world: World, w: War, civ: number, cell: number): number {
  const from = w.places.filter((p) => p.civ === civ && p.tier > 0 && !p.restless), use = from.length ? from : w.places.filter((p) => p.civ === civ);
  const away = reach(world, use.flatMap((p) => p.span))[cell]!;
  return away < 0 ? RULES.least : Math.max(RULES.least, 100 - Math.max(0, away - RULES.near) * RULES.far);
}
export interface Parts { fighters: number; tools: number; morale: number; supply: number; ground: number; walls: number; chief: number; total: number }
/** Everything that makes a side strong at one place, in the order it is multiplied. */
export function strength(world: World, w: War, s: 0 | 1, fight: Fight): Parts {
  const side = w.sides[s], defends = s !== w.ahead, place = w.places.find((p) => p.id === fight.place);
  const wall = place ? RULES.walls[place.tier]! : 100, shut = Math.max(0, Math.ceil((fight.days - RULES.stores) / RULES.clash));
  const p = {
    fighters: fightersOf(w, s), tools: RULES.tools[side.tools], morale: 50 + Math.floor(side.morale / 20), supply: supply(world, w, side.civ, fight.cell),
    ground: defends ? RULES.ground[world.land[fight.cell]!.t] : 100,
    // A place that was taken less than a year ago opens its gates to its own people.
    walls: defends && place && !place.restless ? Math.max(50, wall - shut * 10) : 100,
    chief: side.warChief ? RULES.warChief : 100,
  };
  let n = p.fighters * 1000;
  for (const part of [p.tools, p.morale, p.supply, p.ground, p.walls, p.chief]) n = Math.floor((n * part) / 100);
  return { ...p, total: Math.floor(n / 1000) };
}

/** Where the side that is ahead goes next. Nothing is left to do when there is no answer. */
export function nextTarget(world: World, w: War): Fight | undefined {
  const me = w.sides[w.ahead].civ, foe = w.sides[1 - w.ahead]!.civ;
  const mine = w.owner.flatMap((o, i) => (o === me && !w.contested.includes(i) ? [i] : []));
  const open = (i: number): boolean => w.owner[i] === me || w.owner[i] === foe;
  const far = distance(world, mine, open);
  const at = (cell: number): Fight => { const p = placeAt(w, cell); return { cell: p ? p.span.reduce((a, b) => (far[b]! >= 0 && (far[a]! < 0 || far[b]! < far[a]!) ? b : a)) : cell, place: p?.id, tip: 0, days: 0, storm: false }; };
  const nearest = (cells: number[]): number | undefined => cells.filter((i) => far[i]! >= 0).sort((a, b) => far[a]! - far[b]! || a - b)[0];
  /** The first region on the way to somewhere. */
  const toward = (goal: number): Fight => {
    let i = goal;
    for (let next = i; far[i]! > 1; i = next) next = world.land[i]!.nb.filter((n) => n >= 0 && far[n] === far[i]! - 1).sort((a, b) => a - b)[0]!;
    return at(i);
  };
  const enemy = (i: number): boolean => w.owner[i] === foe || w.contested.includes(i);
  let goals: number[] = [];
  if (w.ahead === 1) {
    // Whoever was attacked wins back what it lost first, and then takes a little of the other's border.
    goals = w.owner.flatMap((o, i) => (o === foe && w.before[i] === me ? [i] : []));
    const gained = w.owner.filter((o, i) => o === me && w.before[i] === foe).length;
    if (!goals.length && gained < RULES.counter) goals = w.owner.flatMap((o, i) => (o === foe && far[i] === 1 && !placeAt(w, i) ? [i] : []));
  } else if (w.goal === 'land') goals = w.wanted.filter(enemy);
  else if (w.goal === 'place') goals = (w.places.find((p) => p.id === w.aim && p.civ === foe)?.span ?? []).slice();
  else if (w.goal === 'raid') goals = w.loot ? [] : w.owner.flatMap((o, i) => (o === foe && far[i] === 1 ? [i] : []));
  else goals = w.places.filter((p) => p.civ === foe).flatMap((p) => p.span);
  const goal = nearest(goals);
  return goal === undefined ? undefined : toward(goal);
}

export interface Setup { owner: ArrayLike<number>; contested: Iterable<number>; places: Omit<Place, 'restless' | 'from' | 'took'>[]; attacker: number; defender: number; goal: Goal; aim?: number; cause: boolean; push?: Push; foePush?: Push; tools?: [Side['tools'], Side['tools']]; warChief?: [boolean, boolean]; seed?: number }
export function declare(world: World, s: Setup): War {
  const side = (k: 0 | 1, civ: number, push: Push, cause: boolean): Side => ({ civ, push, tools: s.tools?.[k] ?? 'bronze', warChief: s.warChief?.[k] ?? false, morale: (cause ? RULES.morale.cause : RULES.morale.none) * 10, dead: 0, won: 0 });
  const w: War = {
    day: 0, seed: s.seed ?? 1, owner: Array.from(s.owner), before: Array.from(s.owner), contested: [...s.contested].sort((a, b) => a - b),
    places: s.places.map((p) => ({ ...p, from: p.civ, restless: 0 })).sort((a, b) => a.id - b.id),
    sides: [side(0, s.attacker, s.push ?? 1, s.cause), side(1, s.defender, s.foePush ?? 1, true)],
    goal: s.goal, aim: s.aim ?? -1, wanted: [], reached: false, ahead: 0, loot: 0,
  };
  if (s.goal === 'land') {
    // The land both claim, and then the nearest open land across the border.
    const open = w.owner.flatMap((o, i) => (o === s.defender && !placeAt(w, i) ? [i] : []));
    const far = distance(world, w.owner.flatMap((o, i) => (o === s.attacker ? [i] : [])), (i) => w.owner[i] === s.defender);
    w.wanted = w.contested.length ? w.contested.filter((i) => !placeAt(w, i)) : [];
    const first = open.filter((i) => far[i] === 1)[0];
    if (!w.wanted.length && first !== undefined) {
      const near = distance(world, [first], (i) => open.includes(i));
      w.wanted = open.filter((i) => near[i]! >= 0).sort((a, b) => near[a]! - near[b]! || a - b).slice(0, RULES.landGoal);
    }
  }
  w.fight = nextTarget(world, w);
  return w;
}

const valueOf = (p: Place): number => RULES.points.place[p.tier]!;
/** What a side has won so far: what it holds of the other's, less what it lost, and one for each clash. */
export function pointsOf(w: War, s: 0 | 1): number {
  const me = w.sides[s], foe = w.sides[1 - s]!;
  let n = (me.won - foe.won) * RULES.points.clash;
  for (const p of w.places) { if (p.civ === me.civ && p.from === foe.civ) n += valueOf(p); if (p.civ === foe.civ && p.from === me.civ) n -= valueOf(p); }
  const inPlace = (i: number, a: number, b: number): boolean => w.places.some((p) => p.civ === a && p.from === b && p.took?.includes(i));
  w.owner.forEach((o, i) => {
    if (o === w.before[i]) return;
    if (o === me.civ && w.before[i] === foe.civ && !inPlace(i, me.civ, foe.civ)) n += RULES.points.land;
    if (o === foe.civ && w.before[i] === me.civ && !inPlace(i, foe.civ, me.civ)) n -= RULES.points.land;
  });
  return Math.max(0, n);
}
/** What the winner's terms cost. Whoever is ahead can always keep what it holds; more has to be earned on top. */
export function costOf(w: War, s: 0 | 1, terms: Terms): number {
  const foe = w.sides[1 - s]!;
  const all = pointsOf(w, s), held = Math.max(0, Math.min(all, all - (w.sides[s].won - foe.won) * RULES.points.clash));
  return (terms.keep ? held : 0) + (terms.tribute ? RULES.points.tribute : 0) + (terms.loyal ? w.places.filter((p) => p.civ === foe.civ).reduce((n, p) => n + valueOf(p), 0) : 0);
}
/** Would this side sign? It must be earned, and it must be tired or clearly weaker. */
export function accepts(world: World, w: War, s: 0 | 1, terms: Terms): boolean {
  const other = (1 - s) as 0 | 1;
  return costOf(w, other, terms) <= pointsOf(w, other) && asksPeace(world, w, s);
}
export function asksPeace(world: World, w: War, s: 0 | 1): boolean {
  if (w.day < RULES.gather || pointsOf(w, (1 - s) as 0 | 1) <= 0) return false;
  if (w.sides[s].morale < RULES.weary * 10) return true;
  const at = w.fight ?? { cell: w.places.find((p) => p.civ === w.sides[s].civ)!.span[0]!, tip: 0, days: 0, storm: false };
  return w.reached && strength(world, w, s, at).total * 100 < strength(world, w, (1 - s) as 0 | 1, at).total * RULES.weak;
}
export function makePeace(world: World, w: War, winner: 0 | 1, terms: Terms, by: Ending['by'] = 'peace'): War {
  const next = copy(w), win = next.sides[winner].civ, foe = next.sides[1 - winner]!.civ;
  // Whatever the winner lost comes back. What it took stays only if the terms say so.
  for (const p of next.places) if ((p.from === win && p.civ === foe) || (!terms.keep && p.from === foe && p.civ === win)) { p.civ = p.from; p.restless = 0; }
  next.owner = next.owner.map((o, i) => { const was = next.before[i]!; return (was === win && o === foe) || (!terms.keep && was === foe && o === win) ? was : o; });
  if (terms.keep) next.contested = next.contested.filter((i) => next.owner[i] !== win || !next.wanted.includes(i));
  // Land stays contested only where the two still meet, and never between a people and those loyal to it.
  next.contested = next.contested.filter((i) => !terms.loyal && world.land[i]!.nb.some((n) => n >= 0 && next.owner[n] === (next.owner[i] === win ? foe : win)));
  next.fight = undefined;
  next.end = { by, winner: win, terms };
  return next;
}
const copy = (w: War): War => ({ ...w, owner: w.owner.slice(), contested: w.contested.slice(), places: w.places.map((p) => ({ ...p })), sides: [{ ...w.sides[0] }, { ...w.sides[1] }], fight: w.fight && { ...w.fight } });

/** People lost are shared out over all places, by size, and the smallest keep at least five. */
function bury(w: War, civ: number, dead: number): void {
  const own = w.places.filter((p) => p.civ === civ), all = own.reduce((n, p) => n + p.folk, 0);
  for (const p of own) p.folk = Math.max(5000, p.folk - Math.floor((p.folk / all) * dead * 1000));
}
/** One game day. `edge` tilts every clash for the forecast; without it, the seed decides. */
export function nextDay(world: World, old: War, edge?: number): War {
  if (old.end) return old;
  const w = copy(old);
  w.day++;
  for (const p of w.places) if (p.restless) p.restless--;
  if (w.fight) w.fight.days += w.day > RULES.gather ? 1 : 0;
  if (w.day <= RULES.gather || (w.day - RULES.gather) % RULES.clash) return w;
  const tired = (s: 0 | 1): void => { const side = w.sides[s]; side.morale = Math.max(0, side.morale - Math.floor((RULES.morale.tired[side.push]! * 10) / (s ? 2 : 1))); };
  tired(0); tired(1);
  const { fight } = w, up = w.ahead, down = (1 - up) as 0 | 1;
  if (!fight) return over(world, answer(world, w));
  const luck = edge ?? 100 - RULES.luck + Math.floor((roll(w.seed, w.day) * (RULES.luck * 2 + 1)) / 1024);
  // The forecast tilts for the one who declared, whoever is ahead.
  const a = Math.floor((strength(world, w, up, fight).total * (edge !== undefined && up === 1 ? 10_000 / edge : luck)) / 100), d = strength(world, w, down, fight).total;
  const force = fight.storm ? 2 : 1;
  fight.tip += Math.trunc((RULES.swing * force * (a - d)) / Math.max(1, a + d));
  const quality = (s: 0 | 1): number => RULES.tools[w.sides[s].tools];
  const lost = (s: 0 | 1, by: number, times: number): number => { const n = Math.min(Math.ceil(fightersOf(w, s) / 5), Math.floor((by * RULES.loss * times + quality(s) - 1) / quality(s))); w.sides[s].dead += n; bury(w, w.sides[s].civ, n); return n; };
  const lossA = lost(up, d, force), lossD = lost(down, a, 1);
  w.last = { a, d, lossA, lossD };
  const mood = (s: 0 | 1, by: number): void => { w.sides[s].morale = clamp(w.sides[s].morale + by * 10, 0, 1000); };
  const [best, other] = a >= d ? [up, down] : [down, up];
  w.sides[best].won++; mood(best, RULES.morale.won); mood(other, -RULES.morale.lost);
  const need = holdOf(w, fight);
  if (fight.tip >= need) take(world, w, mood);
  else if (fight.tip <= -need) {
    // Beaten back. Raiders go home; in a war the other side now comes forward.
    if (w.goal === 'raid') return makePeace(world, w, down, { keep: true, tribute: false, loyal: false }, 'raid');
    w.ahead = down;
    w.fight = nextTarget(world, w);
  }
  return over(world, w);
}
/** Whoever is ahead has what it came for, and there is no peace yet. The other side comes forward if it can: the attacker always, the defender when it is the stronger one. */
function answer(world: World, w: War): War {
  const s = (1 - w.ahead) as 0 | 1, next: War = { ...w, ahead: s };
  if (!w.sides[s].morale) return w;
  const fight = nextTarget(world, next);
  if (!fight || (s === 1 && strength(world, next, 1, fight).total <= strength(world, next, 0, fight).total)) return w;
  return { ...next, fight, reached: false };
}
function take(world: World, w: War, mood: (s: 0 | 1, by: number) => void): void {
  const up = w.ahead, down = (1 - up) as 0 | 1, me = w.sides[up].civ, { fight } = w, place = w.places.find((p) => p.id === fight!.place);
  if (w.goal === 'raid' && up === 0) { w.loot = Math.min(fightersOf(w, 0) * RULES.loot, place ? folkOf(place) * RULES.lootHome : RULES.lootLand); w.end = { by: 'raid', winner: me, terms: { keep: false, tribute: false, loyal: false } }; w.fight = undefined; return; }
  if (place) {
    if (w.places.filter((p) => p.civ === place.civ).length === 1) {
      // The last home falls. That people is gone, and all it had goes to the winner.
      w.owner = w.owner.map((o) => (o === place.civ ? me : o));
      w.contested = [];
      place.restless = place.from === me ? 0 : RULES.restless;
      place.civ = me;
      w.fight = undefined;
      w.reached = up === 0;
      w.end = { by: 'gone', winner: me, terms: { keep: true, tribute: false, loyal: false } };
      return;
    }
    const land = landOf(world, w, place);
    place.took = place.from === me ? undefined : land;
    for (const i of land) w.owner[i] = me;
    place.restless = place.from === me ? 0 : RULES.restless;
    place.civ = me;
    mood(up, Math.floor(RULES.morale.place[place.tier]! / 2)); mood(down, -RULES.morale.place[place.tier]!);
  } else { w.owner[fight!.cell] = me; if (up === 0 || w.before[fight!.cell] !== me) w.contested = w.contested.filter((i) => i !== fight!.cell); mood(up, RULES.morale.land / 2); mood(down, -RULES.morale.land); }
  w.fight = nextTarget(world, w);
  if (!w.fight && up === 0) w.reached = true;
}
/** Whoever has no will left cannot push forward any more: it can only defend itself. */
function over(world: World, w: War): War {
  if (!w.end && w.sides[w.ahead].morale === 0) { w.ahead = (1 - w.ahead) as 0 | 1; w.fight = nextTarget(world, w); }
  return w;
}
/** Is the winner content to stop? When it has what it came for, or is too tired to go on. */
export function content(w: War, s: 0 | 1): boolean {
  if (w.sides[s].morale < RULES.weary * 10 || (s === 1 && !w.fight)) return true;
  if (s === 1) return false;
  return w.goal === 'loyal' ? costOf(w, 0, { keep: true, tribute: false, loyal: true }) <= pointsOf(w, 0) : w.goal !== 'all' && w.reached;
}
/** Nobody has won anything, and both are tired, or one is after three years: everything goes back to how it was. */
export const stalled = (w: War): boolean => !pointsOf(w, 0) && !pointsOf(w, 1) && w.day > RULES.gather && (w.day > RULES.year * 3 ? w.sides.some((x) => x.morale < RULES.weary * 10) : w.sides.every((x) => x.morale < RULES.weary * 10));
/** A war that dies out by itself. When nobody on either side will fight on, whoever won more keeps what it holds. */
export function diesOut(w: War): { winner: 0 | 1; terms: Terms } | undefined {
  if (w.end) return undefined;
  if (stalled(w)) return { winner: 0, terms: { keep: false, tribute: false, loyal: false } };
  if (w.day <= RULES.gather || w.sides.some((x) => x.morale > 0)) return undefined;
  return { winner: pointsOf(w, 1) > pointsOf(w, 0) ? 1 : 0, terms: { keep: true, tribute: false, loyal: false } };
}
/** What a people that runs itself does: a steady push for land, and everyone it can spare when its homes are at stake. */
export function planOf(w: War, s: 0 | 1): Push {
  const { fight } = w, me = w.sides[s].civ, place = w.places.find((p) => p.id === fight?.place);
  if (['place', 'loyal', 'all'].includes(w.goal) || w.places.some((p) => p.from === me && p.civ !== me && p.tier > 0) || (fight && s !== w.ahead && place && place.tier > 0)) return 2;
  return w.sides[s].morale < 400 ? 0 : 1;
}
/** What a people asks for when it has won: all it holds, tribute if there is enough, loyalty if that is its goal. */
export function bestTerms(w: War, s: 0 | 1): Terms {
  const base: Terms = { keep: true, tribute: false, loyal: false };
  const loyal = { ...base, loyal: true }, tribute = { ...base, tribute: true };
  if (w.goal === 'loyal' && costOf(w, s, loyal) <= pointsOf(w, s)) return loyal;
  return costOf(w, s, tribute) <= pointsOf(w, s) ? tribute : base;
}
export interface Outcome { won: boolean; days: number; war: War }
/** Plays a war to its end. `you` keeps its push, and the other side plans for itself. */
export function playOut(world: World, start: War, edge?: number, you: 0 | 1 = 0, most = 900): Outcome {
  const other = (1 - you) as 0 | 1;
  let w = start;
  while (!w.end && w.day < most) {
    if (w.goal !== 'raid') {
      w = copy(w); w.sides[other].push = planOf(w, other);
    }
    w = nextDay(world, w, edge);
    if (w.end) break;
    for (const s of [0, 1] as const) if (!w.end && content(w, s) && asksPeace(world, w, (1 - s) as 0 | 1)) w = makePeace(world, w, s, bestTerms(w, s));
    const out = diesOut(w);
    if (out) w = makePeace(world, w, out.winner, out.terms, 'tired');
  }
  const me = w.sides[0].civ;
  const won = w.goal === 'raid' ? w.loot > 0 : w.goal === 'all' ? w.end?.by === 'gone' && w.end.winner === me : w.goal === 'loyal' ? !!w.end?.terms.loyal && w.end.winner === me : w.goal === 'place' ? w.places.find((p) => p.id === w.aim)!.civ === me : w.wanted.length > 0 && w.wanted.every((i) => w.owner[i] === me && !w.contested.includes(i));
  return { won, days: w.day, war: w };
}
export const WORDS = ['Very unlikely', 'Unlikely', 'Could go either way', 'Could go either way', 'Likely', 'Very likely'] as const;
/** The forecast: the same war with everything a little worse and a little better than it looks. */
export function forecast(world: World, w: War, you: 0 | 1 = 0, scouted = true): { word: (typeof WORDS)[number]; wins: number; from: number; to: number; dead: [number, number] } {
  const spread = scouted ? [80, 90, 100, 110, 125] : [60, 80, 100, 125, 165];
  const all = spread.map((e) => playOut(world, w, e, you)), good = all.filter((o) => o.won), use = good.length ? good : all;
  const days = use.map((o) => o.days - w.day), dead = use.map((o) => o.war.sides[you].dead - w.sides[you].dead);
  return { word: WORDS[good.length]!, wins: good.length, from: Math.min(...days), to: Math.max(...days), dead: [Math.min(...dead), Math.max(...dead)] };
}
