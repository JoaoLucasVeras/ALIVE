/**
 * The stages of a people, as proposed in docs/STAGES_DESIGN.md. Whole numbers only, no chance, and
 * ties go to the lower number, so the same start always gives the same people.
 */
export type Stage = 0 | 1 | 2 | 3 | 4;
export type Way = 'war' | 'gift' | 'crown' | 'council' | 'capital' | 'governors';
export interface Need { people: number; places: number; villages: number; towns: number; seats: number }
export const RULES = {
  /** What each stage asks for. A town counts as a village too. */
  needs: [
    { people: 0, places: 0, villages: 0, towns: 0, seats: 0 },
    { people: 80, places: 2, villages: 1, towns: 0, seats: 0 },
    { people: 300, places: 4, villages: 0, towns: 1, seats: 0 },
    { people: 1000, places: 8, villages: 0, towns: 3, seats: 0 },
    { people: 3000, places: 12, villages: 0, towns: 0, seats: 3 },
  ] as Need[],
  /** Places each stage holds well. An empire holds this many for each province, and never fewer than a kingdom. */
  holds: [2, 5, 10, 20, 10],
  councilHolds: 26,
  capitalHolds: 8,
  governorsHold: 12,
  /** People a town needs to lead a province, and the least regions between two such towns. */
  seatPeople: 300,
  seatApart: 6,
  /** Days a step takes, and a new way to rule. */
  season: 15,
  /** Days before the way to rule can change again, and days far too small before a stage is lost. */
  year: 60,
  /** Growth in thousandths a day. Half when crowded or not held well. */
  growth: 5,
  /** Under a strong crown, places further away than this grow a quarter slower. */
  crownReach: 8,
  /** Demo only: days to send settlers, how many go, and how many must be home. */
  party: 20, warParty: 15, settlers: 10, home: 60,
  tiers: [0, 50, 150, 400], most: [1, 2, 4, 7], room: 100,
} as const;
export const WAYS: Partial<Record<Stage, readonly [Way, Way]>> = { 2: ['war', 'gift'], 3: ['crown', 'council'], 4: ['capital', 'governors'] };

export interface Site { id: number; /** Regions from the first home. */ away: number; /** Most regions it has room for here. */ space: number }
export interface Place { site: number; /** Thousandths of a person. */ folk: number; tier: 0 | 1 | 2 | 3; regions: number }
export interface People {
  day: number;
  places: Place[];
  stage: Stage;
  /** The way chosen at each stage. Only the present stage's way works. */
  ways: Partial<Record<Stage, Way>>;
  wayDay: number;
  /** The step being taken. */
  step?: { way?: Way; left: number };
  /** Days it has been far too small for its stage. */
  low: number;
  hungry: number;
  party: number;
  /** Most tier its knowledge allows: villages in the Stone era, towns from Bronze, cities from Medieval. */
  knows: 1 | 2 | 3;
}
export interface Map { sites: Site[]; apart: (a: number, b: number) => number }

export const start = (knows: 1 | 2 | 3 = 2): People =>
  ({ day: 0, places: [{ site: 0, folk: 10_000, tier: 0, regions: 1 }], stage: 0, ways: {}, wayDay: -RULES.year, low: 0, hungry: 0, party: 0, knows });
export const folkOf = (p: Place): number => Math.floor(p.folk / 1000);
export const total = (g: People): number => g.places.reduce((n, p) => n + folkOf(p), 0);
export const wayOf = (g: People): Way | undefined => g.ways[g.stage];

/** Towns that can lead a province: the largest first, and not too close together. The first home always leads one. */
export function seatsOf(map: Map, g: People): number[] {
  const fit = g.places.filter((p) => p.tier >= 2 && folkOf(p) >= RULES.seatPeople);
  fit.sort((a, b) => (a.site === 0 ? -1 : b.site === 0 ? 1 : b.folk - a.folk || a.site - b.site));
  const out: number[] = [];
  for (const p of fit) if (out.every((s) => map.apart(s, p.site) >= RULES.seatApart)) out.push(p.site);
  return out;
}
export function countOf(map: Map, g: People): Need {
  return { people: total(g), places: g.places.length, villages: g.places.filter((p) => p.tier >= 1).length, towns: g.places.filter((p) => p.tier >= 2).length, seats: seatsOf(map, g).length };
}
const KEYS = ['people', 'places', 'villages', 'towns', 'seats'] as const;
export const meets = (have: Need, need: Need): boolean => KEYS.every((k) => have[k] >= need[k]);
/** Three quarters of what a stage needs, rounded down, but never none of something it needs. */
export const floorOf = (need: Need): Need => Object.fromEntries(KEYS.map((k) => [k, need[k] ? Math.max(1, Math.floor((need[k] * 3) / 4)) : 0])) as unknown as Need;
export const canStep = (map: Map, g: People): boolean => g.stage < 4 && !g.step && meets(countOf(map, g), RULES.needs[g.stage + 1]!);
export const tooSmall = (map: Map, g: People): boolean => !meets(countOf(map, g), floorOf(RULES.needs[g.stage]!));

export function holds(map: Map, g: People): number {
  const way = wayOf(g);
  if (g.stage < 4) return way === 'council' ? RULES.councilHolds : RULES.holds[g.stage]!;
  const each = way === 'capital' ? RULES.capitalHolds : way === 'governors' ? RULES.governorsHold : RULES.holds[4];
  return Math.max(RULES.holds[3], seatsOf(map, g).length * each);
}
/** Places not held well: the furthest from the first home. */
export function loose(map: Map, g: People): Set<number> {
  const order = g.places.map((p) => map.sites[p.site]!).sort((a, b) => a.away - b.away || a.id - b.id);
  return new Set(order.slice(holds(map, g)).map((s) => s.id));
}
export function takeStep(map: Map, g: People, way?: Way): People {
  const ways = WAYS[(g.stage + 1) as Stage];
  if (!canStep(map, g) || (ways ? !way || !ways.includes(way) : way)) return g;
  return { ...g, step: { way, left: RULES.season } };
}
export const canChange = (g: People): boolean => !!wayOf(g) && !g.step && g.day - g.wayDay >= RULES.year;
export function changeWay(g: People, way: Way): People {
  if (!canChange(g) || way === wayOf(g) || !WAYS[g.stage]?.includes(way)) return g;
  return { ...g, ways: { ...g.ways, [g.stage]: way }, wayDay: g.day };
}

/** One game day. */
export function nextDay(map: Map, g: People, famine = false): People {
  const hungry = famine ? g.hungry + 1 : 0;
  const slack = loose(map, g), way = wayOf(g);
  const places = g.places.map((p): Place => {
    const site = map.sites[p.site]!;
    let rate = RULES.growth * 1000;
    if (slack.has(p.site) || folkOf(p) > p.regions * RULES.room) rate /= 2;
    if (way === 'crown' && site.away > RULES.crownReach) rate = Math.floor((rate * 3) / 4);
    const folk = p.folk + (!famine ? Math.floor((p.folk * rate) / 1_000_000) : hungry > 5 ? -Math.floor(p.folk / 100) : 0);
    let { tier } = p;
    while (tier < g.knows && folk >= RULES.tiers[tier + 1]! * 1000) tier++;
    const regions = Math.max(p.regions, Math.min(RULES.most[tier]!, site.space, Math.ceil(Math.floor(folk / 1000) / RULES.room)));
    return { ...p, folk, tier, regions };
  });
  // Demo only: people settle new places by themselves, up to two more than the stage holds well.
  let party = famine ? 0 : g.party + 1;
  const used = new Set(places.map((p) => p.site)), site = map.sites.find((s) => !used.has(s.id));
  const from = places.filter((p) => p.tier >= 1 && folkOf(p) >= RULES.home).sort((a, b) => b.folk - a.folk || a.site - b.site)[0];
  if (!site || !from || places.length >= holds(map, g) + 2) party = 0;
  else if (party >= (way === 'war' ? RULES.warParty : RULES.party)) {
    party = 0;
    from.folk -= RULES.settlers * 1000;
    places.push({ site: site.id, folk: RULES.settlers * 1000, tier: 0, regions: 1 });
  }
  const next: People = { ...g, day: g.day + 1, hungry, places, party };
  if (next.step) {
    const left = next.step.left - 1;
    if (left > 0) next.step = { ...next.step, left };
    else {
      const stage = (g.stage + 1) as Stage;
      next.ways = { ...g.ways, [stage]: next.step.way };
      next.wayDay = next.day;
      next.stage = stage;
      next.low = 0;
      delete next.step;
    }
  }
  next.low = tooSmall(map, next) ? next.low + 1 : 0;
  if (next.low >= RULES.year) { next.stage = (next.stage - 1) as Stage; next.low = 0; delete next.step; }
  return next;
}
/** Demo only: a lost war takes the half of the places furthest from home. War itself is item 20. */
export function loseWar(map: Map, g: People): People {
  const order = [...g.places].sort((a, b) => map.sites[a.site]!.away - map.sites[b.site]!.away || a.site - b.site);
  const keep = new Set(order.slice(0, Math.max(1, Math.ceil(order.length / 2))).map((p) => p.site));
  return { ...g, places: g.places.filter((p) => keep.has(p.site)), party: 0 };
}
