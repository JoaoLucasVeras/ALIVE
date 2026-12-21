/**
 * How a place spreads, as proposed in docs/SETTLEMENT_DESIGN.md. Whole numbers only, no chance, and
 * ties go to the lower region id, so the same start always gives the same place.
 */
export const RULES = {
  /** People one region has room for. */
  room: 100,
  /** Most regions for a camp, village, town and city. */
  most: [1, 2, 4, 7],
  /** People needed for each tier. */
  tiers: [0, 50, 150, 400],
  /** Days it takes to spread to one more region. */
  days: 10,
  /** How far from its first region a place may spread. */
  reach: 2,
  /** Growth in thousandths of the people per day, and what is left of it when crowded. */
  growth: 5,
  crowdedShare: 500,
  /** Share of fields and forest left once built over, in thousandths. */
  builtOver: 500,
  points: { easy: 2, fair: 1, hard: 0, water: 1, touch: 1, step: -1, worked: -1, order: 3 },
} as const;

export type Terrain = 'plains' | 'forest' | 'hills' | 'mountain' | 'water' | 'wetland' | 'desert' | 'tundra';
export interface Region {
  id: number;
  terrain: Terrain;
  /** Neighbours by id; -1 is the edge of the map. */
  next: readonly number[];
  /** A river runs through it, or the sea lies beside it. */
  fresh: boolean;
}
export interface Land {
  region: (id: number) => Region | undefined;
  steps: (a: number, b: number) => number;
  /** Whose land it is: ours, nobody's, theirs, or claimed by both. */
  holder: (id: number) => 'ours' | 'free' | 'theirs' | 'contested';
  /** Covered by another place, of any people. */
  taken: (id: number) => boolean;
  /** Has fields, or forest where people cut wood. */
  worked: (id: number) => boolean;
}
export interface Place {
  /** Its regions, oldest first. The first is its centre and never changes. */
  span: number[];
  people: number;
  /** Tiers are never lost. */
  tier: 0 | 1 | 2 | 3;
  /** Days spent on the next region, once one is needed. */
  building: number;
  /** A region the player's order points at. */
  order?: number;
}
/** What a tier needs besides people. The examples give it when they want to. */
export type Allowed = (tier: 1 | 2 | 3) => boolean;

export const wanted = (people: number): number => Math.max(1, Math.ceil(people / RULES.room));
/** How many regions its people really fill. The newest ones empty first. */
export const lived = (place: Place): number => Math.min(place.span.length, wanted(place.people));
export const isFull = (place: Place): boolean => place.people > place.span.length * RULES.room;

export type No = 'mountain' | 'water' | 'far' | 'taken' | 'theirs' | 'contested' | 'free';
/** Why a place cannot spread to a region, or undefined when it can. */
export function refusal(land: Land, place: Place, id: number): No | undefined {
  const region = land.region(id);
  if (!region || region.terrain === 'water') return 'water';
  if (region.terrain === 'mountain') return 'mountain';
  if (land.taken(id)) return 'taken';
  const holder = land.holder(id);
  if (holder !== 'ours') return holder;
  if (land.steps(place.span[0] ?? id, id) > RULES.reach) return 'far';
  return undefined;
}

export interface Reason {
  what: 'ground' | 'water' | 'touch' | 'step' | 'worked' | 'order';
  points: number;
}
export interface Choice {
  id: number;
  points: number;
  reasons: Reason[];
}
function pointsFor(land: Land, place: Place, region: Region): Choice {
  const p = RULES.points;
  const centre = place.span[0] ?? region.id;
  const ground = region.terrain === 'plains' ? p.easy : region.terrain === 'hills' ? p.hard : p.fair;
  const touching = region.next.filter((n) => place.span.includes(n)).length;
  const reasons: Reason[] = [
    { what: 'ground', points: ground },
    { what: 'touch', points: touching * p.touch },
  ];
  if (region.fresh) reasons.push({ what: 'water', points: p.water });
  const away = land.steps(centre, region.id) - 1;
  if (away > 0) reasons.push({ what: 'step', points: away * p.step });
  if (land.worked(region.id)) reasons.push({ what: 'worked', points: p.worked });
  if (place.order !== undefined && land.steps(region.id, place.order) < land.steps(centre, place.order)) {
    reasons.push({ what: 'order', points: p.order });
  }
  return { id: region.id, points: reasons.reduce((sum, r) => sum + r.points, 0), reasons };
}

/** Every region around a place that it could spread to, the best first. */
export function choices(land: Land, place: Place): Choice[] {
  const around = [...new Set(place.span.flatMap((id) => land.region(id)?.next ?? []))].sort((a, b) => a - b);
  return around
    .filter((id) => id >= 0 && !place.span.includes(id) && !refusal(land, place, id))
    .map((id) => pointsFor(land, place, land.region(id)!))
    .sort((a, b) => b.points - a.points || a.id - b.id);
}

export type State = 'room' | 'spreading' | 'needsTier' | 'boxedIn' | 'largest' | 'emptier';
export function stateOf(land: Land, place: Place): State {
  if (!isFull(place)) return lived(place) < place.span.length ? 'emptier' : 'room';
  if (place.span.length >= RULES.most[place.tier]) return place.tier === 3 ? 'largest' : 'needsTier';
  return choices(land, place).length ? 'spreading' : 'boxedIn';
}
/** Full, with no region on the way. */
export const isCrowded = (state: State): boolean => state === 'needsTier' || state === 'boxedIn' || state === 'largest';

function raiseTier(place: Place, allowed: Allowed): Place {
  let { tier } = place;
  while (tier < 3 && place.people >= (RULES.tiers[tier + 1] ?? Infinity) && allowed((tier + 1) as 1 | 2 | 3)) tier++;
  return { ...place, tier };
}

/** One game day without growth: a tier if it is due, then work on the next region. */
export function settle(land: Land, before: Place, allowed: Allowed = () => true): Place {
  const place = raiseTier(before, allowed);
  if (stateOf(land, place) !== 'spreading') return { ...place, building: 0 };
  const building = place.building + 1;
  const best = choices(land, place)[0];
  if (building < RULES.days || !best) return { ...place, building };
  return { ...place, building: 0, span: [...place.span, best.id] };
}

/** People who join in one day, in thousandths of a person. Only when fed and housed. */
export function growth(land: Land, place: Place): number {
  const full = place.people * RULES.growth;
  return isCrowded(stateOf(land, place)) ? Math.floor((full * RULES.crowdedShare) / 1000) : full;
}
