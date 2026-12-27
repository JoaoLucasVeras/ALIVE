import type { GameData } from '@alive/data';
import { distance } from '@alive/hex';
import type { Land, Terrain } from '@alive/mapgen';
import type { Region as RealRegion, Fx, Guidance, Row, World } from '@alive/sim';
import { testMap } from '@alive/mapgen';
import { createRegion, createWorld, FOG, fx, rng, startingGuidance } from '@alive/sim';
import type { Catalogue } from './catalogue.ts';
import type { Ground } from './ground.ts';
import { makeGround } from './ground.ts';

/** The game's own region, with what later steps will add to it. */
export interface Region extends RealRegion {
  contested: boolean;
  /** Kept here since report 016. The game now has a table of its own for them. */
  deposits: { good: number; left: Fx; size: Fx }[];
}
export interface Civilisation extends Row {
  guidance: Guidance;
  known: boolean[];
  research: Fx;
  researching: number;
  trust: Fx[];
  atWar: number[];
  /** What it decided today, each with its reason. */
  reasons: { goal: number; score: Fx; workers: number; cause: string; region: number }[];
  score: number;
}
export interface Settlement extends Row {
  civ: number;
  /** 0 camp, 1 village, 2 town, 3 city. */
  tier: number;
  region: number;
  /** Every region it can work. */
  reach: number[];
  people: Fx;
  hungryDays: number;
  buildings: number[];
  /** Workers at gathering, then in each building. */
  jobs: Fx[];
  store: number;
  roadTo: number;
}
export interface Store extends Row {
  civ: number;
  amounts: Fx[];
  change: Fx[];
}
export interface Mover extends Row {
  civ: number;
  kind: 'caravan' | 'scout';
  home: number;
  route: number[];
  at: number;
  progress: Fx;
  cargo: Fx;
  good: number;
}
export interface Deal extends Row {
  from: number;
  to: number;
  give: number;
  get: number;
  amount: Fx;
}

/** Peoples and places are stand-ins, so their tables differ from the game's. */
export interface TestWorld extends Omit<
  World,
  'civilisations' | 'settlements' | 'stores' | 'movers'
> {
  regions: Region[];
  civilisations: Civilisation[];
  settlements: Settlement[];
  stores: Store[];
  movers: Mover[];
  deals: Deal[];
}

/** One settlement for this many land regions: mockup 0.2 with every people an empire. */
export const LAND_PER_SETTLEMENT = 14;
/**
 * One independent people for this many land regions. The game has half as many since report 027. This
 * stays, so that new times can be compared with report 016.
 */
export const LAND_PER_INDEPENDENT = 25;

/** The middle of the ranges in mockup 0.2. */
const PEOPLE = [14, 80, 240, 560];
const BUILDINGS = [2, 8, 20, 40];
const REACH = [1, 1, 2, 2];

export interface TestGame {
  ground: Ground;
  world: TestWorld;
  data: GameData;
}

export function makeTestGame(
  land: number,
  civs: number,
  data: GameData,
  catalogue: Catalogue,
  seed = 2027,
): TestGame {
  const ground = makeGround(land, seed);
  const base = createWorld({ seed, civilisations: civs }, data, {
    ...testMap(),
    starts: [],
  });
  const luck = rng.createStream(seed, 'test world');
  const settlements = placeSettlements(ground, civs, luck, catalogue);
  const world: TestWorld = {
    ...base,
    size: ground.size,
    deposits: [],
    regions: ground.terrain.map((terrain, id) => ({
      ...createRegion(landOf(ground, terrain, id), civs),
      fog: Array.from({ length: civs }, () => FOG.seen),
      contested: false,
      deposits: catalogue.found[terrain].map((good) => {
        const size = fx(600 + rng.int(luck, 900));
        return { good, left: size, size };
      }),
      // Water too, as in report 016, so that the work measured stays the same.
      fertility: fx(1),
    })),
    civilisations: Array.from({ length: civs }, (_, id) =>
      makeCivilisation(id, civs, catalogue, luck),
    ),
    settlements,
    stores: settlements.map((settlement) => ({
      id: settlement.id,
      civ: settlement.civ,
      amounts: catalogue.goods.map(() => fx(100 + rng.int(luck, 400))),
      change: catalogue.goods.map(() => fx(0)),
    })),
    movers: [],
    deals: [],
  };
  // One caravan for each settlement of a civilisation, and four scouts for each civilisation.
  const homes = settlements.filter((settlement) => settlement.civ >= 0);
  const scouts = Array.from({ length: civs * 4 }, (_, i) => homes.find((s) => s.civ === i % civs));
  for (const [index, home] of [...homes, ...scouts].entries()) {
    if (!home) continue;
    world.movers.push({
      id: world.movers.length,
      civ: home.civ,
      kind: index < homes.length ? 'caravan' : 'scout',
      home: home.id,
      route: [home.region],
      at: 0,
      progress: fx(0),
      cargo: fx(20),
      good: rng.int(luck, catalogue.goods.length),
    });
  }
  for (let from = 0; from < civs; from++) {
    for (let to = 0; to < civs; to++) {
      if (from === to || !rng.chance(luck, fx(0.5))) continue;
      world.deals.push({
        id: world.deals.length,
        from,
        to,
        give: rng.int(luck, catalogue.goods.length),
        get: rng.int(luck, catalogue.goods.length),
        amount: fx(10),
      });
    }
  }
  return { ground, world, data };
}

/** The speed test has no rivers or climate: nothing here reads them yet. */
function landOf(ground: Ground, terrain: Terrain, id: number): Land {
  const near = ground.near[id] ?? [];
  return {
    id,
    ...(ground.cells[id] ?? { col: 0, row: 0 }),
    mix: [{ terrain, share: fx(1) }],
    temperature: 'mild',
    rainfall: 'medium',
    rivers: [],
    coast: terrain !== 'sea' && near.some((other) => ground.terrain[other] === 'sea'),
    site: null,
    resources: [],
  };
}

/** The tick loop and the fingerprint do not look inside the tables that differ. */
export const asWorld = (world: TestWorld): World => world as unknown as World;

function makeCivilisation(
  id: number,
  civs: number,
  catalogue: Catalogue,
  luck: rng.RngStream,
): Civilisation {
  const guidance = startingGuidance();
  guidance.focus.expansion = 'high';
  guidance.focus.trade = 'high';
  guidance.focus.technology = 'low';
  return {
    id,
    guidance,
    known: catalogue.technologies.map((_, index) => index % 2 === 0),
    research: fx(0),
    researching: 1,
    trust: Array.from({ length: civs }, () => fx(rng.int(luck, 100) - 40)),
    // A ring of wars: everyone fights about a quarter of the others.
    atWar: Array.from({ length: civs }, (_, other) => other).filter(
      (other) => other !== id && (other + id) % 4 === 0,
    ),
    reasons: [],
    score: 0,
  };
}

function placeSettlements(
  ground: Ground,
  civs: number,
  luck: rng.RngStream,
  catalogue: Catalogue,
): Settlement[] {
  const cell = (id: number) => ground.cells[id] ?? { col: 0, row: 0 };
  const free = rng.shuffle(
    luck,
    ground.terrain.flatMap((terrain, id) =>
      terrain === 'sea' || terrain === 'mountain' ? [] : [id],
    ),
  );
  // Capitals: each next one is as far as possible from the others.
  const capitals = free.slice(0, 1);
  const gap = free.map((id) => distance(cell(id), cell(capitals[0] ?? 0)));
  while (capitals.length < civs) {
    const best = gap.reduce((top, value, i) => (value > (gap[top] ?? 0) ? i : top), 0);
    const chosen = free[best] ?? 0;
    capitals.push(chosen);
    free.forEach((id, i) => (gap[i] = Math.min(gap[i] ?? 0, distance(cell(id), cell(chosen)))));
  }
  // The other places, spread over the land and given to the nearest capital.
  const wanted = Math.max(civs, Math.round(ground.land / LAND_PER_SETTLEMENT));
  const taken = new Set(capitals);
  const places = capitals.map((region, civ) => ({ region, civ, far: 0 }));
  for (const apart of [3, 2, 1]) {
    for (const region of free) {
      if (places.length >= wanted) break;
      if (taken.has(region) || places.some((p) => distance(cell(p.region), cell(region)) < apart))
        continue;
      const fars = capitals.map((capital) => distance(cell(capital), cell(region)));
      const far = Math.min(...fars);
      taken.add(region);
      places.push({ region, civ: fars.indexOf(far), far });
    }
  }
  // The nearest to the capital are the largest, in the shares of an empire of 34 in mockup 0.2.
  const rows = places.map((place) => {
    const own = places.filter((other) => other.civ === place.civ);
    const rank = own.filter(
      (o) => o.far < place.far || (o.far === place.far && o.region < place.region),
    ).length;
    const share = (rank * 34) / own.length;
    return { ...place, tier: share < 4 ? 3 : share < 11 ? 2 : share < 23 ? 1 : 0 };
  });
  const independents = Math.round(ground.land / LAND_PER_INDEPENDENT);
  for (const region of free) {
    if (rows.length >= places.length + independents) break;
    if (!taken.has(region)) rows.push({ region, civ: -1, far: 0, tier: 0 });
  }
  return rows.map(({ region, civ, tier }, id): Settlement => {
    const older = rows
      .slice(0, id)
      .map((row, other) => ({ ...row, other, gap: distance(cell(row.region), cell(region)) }))
      .filter((row) => row.civ === civ && civ >= 0)
      .sort((a, b) => a.gap - b.gap || a.other - b.other)[0];
    const buildings = Array.from({ length: BUILDINGS[tier] ?? 0 }, () =>
      rng.int(luck, catalogue.buildings.length),
    );
    return {
      id,
      civ,
      tier,
      region,
      reach: around(ground, region, REACH[tier] ?? 1),
      people: fx(PEOPLE[tier] ?? 0),
      hungryDays: 0,
      buildings,
      jobs: [fx(0), ...buildings.map(() => fx(0))],
      store: id,
      // Three places in four have a road to the nearest older one.
      roadTo: older && id % 4 !== 0 ? older.other : -1,
    };
  });
}

/** A region and everything within so many steps of it, the nearest first. */
export function around(ground: Ground, start: number, steps: number): number[] {
  const found = [start];
  let from = 0;
  for (let step = 0; step < steps; step++) {
    const end = found.length;
    for (; from < end; from++) {
      for (const next of ground.near[found[from] ?? 0] ?? [])
        if (!found.includes(next)) found.push(next);
    }
  }
  return found;
}
