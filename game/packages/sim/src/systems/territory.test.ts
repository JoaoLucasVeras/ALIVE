import type { Terrain } from '@alive/data';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { cellToId, distance, idToCell, neighbourIds } from '@alive/hex';
import { isWater } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { growClaims } from '../claims.ts';
import type { Stage } from '../civilisation.ts';
import { fx } from '../fx.ts';
import { hashWorld } from '../hash-world.ts';
import { claimStrength, FOG, setClaim } from '../region.ts';
import { deserialize, serialize } from '../save/index.ts';
import type { Settlement } from '../settlement.ts';
import { createSettlement } from '../settlement.ts';
import { updateSight } from '../sight.ts';
import { coverLand, spreadChoices, stateIn } from '../spreading.ts';
import { startGame } from '../start-game.ts';
import { step, TICKS_PER_DAY } from '../step.ts';
import { withoutDisasters } from '../test-people.ts';
import type { World } from '../world.ts';
import { createWorld } from '../world.ts';
import { spreadPlaces } from './spreading.ts';

const data = loadGameData(gameData);
const { full: FULL, perDay, workedPerDay } = data.defaults.claims;
const SLOW = Math.ceil(FULL / perDay);
const FAST = Math.ceil(FULL / workedPerDay);
const SIZE = { cols: 15, rows: 11 };
const at = (col: number, row: number): number => cellToId(SIZE, { col, row });
const HERE = at(5, 5);
const [EAST, , , WEST] = neighbourIds(SIZE, HERE) as [number, number, number, number];
const away = (a: number, b: number): number => distance(idToCell(SIZE, a), idToCell(SIZE, b));
const sorted = (ids: Iterable<number>): number[] => [...ids].sort((a, b) => a - b);

/** Plains without anything to gather, but for what is given by region, and two peoples. */
function land(ground: Record<number, Terrain> = {}, resources: Record<number, string[]> = {}) {
  const world = createWorld({ seed: 1, civilisations: 2 }, data, {
    size: SIZE,
    regions: Array.from({ length: SIZE.cols * SIZE.rows }, (_, id) => ({
      ...{ id, ...idToCell(SIZE, id), mix: [{ terrain: ground[id] ?? 'plains', share: fx(1) }] },
      ...{ temperature: 'mild' as const, rainfall: 'medium' as const, rivers: [], site: null },
      coast: ground[id] !== 'sea' && neighbourIds(SIZE, id).some((near) => ground[near] === 'sea'),
      resources: resources[id] ?? [],
    })),
    ...{ overseas: [], starts: [], independents: [], unfair: false },
  });
  const settle = (civ: number | null, region: number, change: Partial<Settlement> = {}) => {
    const id = world.settlements.length;
    const home = { ...createSettlement(id, civ, region), people: fx(60), ...change };
    world.settlements.push(home);
    for (const each of home.regions) coverLand(world, home, each, data);
    updateSight(world, data);
    return home;
  };
  const become = (stage: Stage, civ = 0): void => {
    const people = world.civilisations[civ];
    if (people) people.stage = stage;
  };
  const pass = (days: number, toward?: number): void => {
    const order = new Map(toward === undefined ? [] : [[0, toward] as const]);
    for (let i = 0; i < days; i++) growClaims(world, data, order);
  };
  const region = (id: number) => {
    const found = world.regions[id];
    if (!found) throw new Error(`no region ${id}`);
    return found;
  };
  const owned = (civ = 0): number[] =>
    world.regions.flatMap(({ id, owner }) => (owner === civ ? [id] : []));
  const within = (reach: number, from = HERE): number[] =>
    world.regions.flatMap(({ id }) => (away(from, id) <= reach ? [id] : []));
  return { world, settle, become, pass, region, owned, within };
}

describe('whose claims grow', () => {
  it('a band holds only the regions it stands on, even with a town', () => {
    const { world, settle, pass, owned, region } = land();
    settle(0, HERE, { tier: 'town', regions: [HERE, EAST] });
    pass(200);
    expect(owned()).toEqual(sorted([HERE, EAST]));
    expect(world.regions.filter(({ claims }) => claims.length > 0)).toHaveLength(2);
    expect(region(HERE).claims).toEqual([{ civ: 0, strength: FULL }]);
  });

  // The table of tiers in docs/GAME_VISION.md.
  it.each([
    ['camp', 0],
    ['village', 1],
    ['town', 2],
  ] as const)('a %s of a tribe reaches %i regions around it', (tier, reach) => {
    const { settle, become, pass, owned, within } = land();
    settle(0, HERE, { tier });
    become('tribe');
    pass(SLOW);
    expect(owned()).toEqual(within(reach));
    pass(SLOW);
    expect(owned()).toEqual(within(reach));
  });

  it('it is measured from every region a place covers, and from every place', () => {
    const { settle, become, pass, owned, within } = land();
    const far = at(10, 5);
    settle(0, HERE, { tier: 'village', regions: [HERE, EAST] });
    settle(0, far, { tier: 'village' });
    become('tribe');
    pass(SLOW);
    expect(owned()).toEqual(sorted(new Set([...within(1), ...within(1, EAST), ...within(1, far)])));
  });

  it('a border grows outward as a place covers another region', () => {
    const { world, settle, become, pass, owned, within } = land();
    const home = settle(0, HERE, { tier: 'village', people: fx(101) });
    become('tribe');
    pass(SLOW);
    expect(owned()).toEqual(within(1));
    for (let i = 0; i < data.defaults.spreading.days; i++) spreadPlaces(world, data);
    const next = home.regions[1] ?? -1;
    expect(home.regions).toHaveLength(2);
    updateSight(world, data);
    pass(SLOW);
    expect(owned()).toEqual(sorted(new Set([...within(1), ...within(1, next)])));
  });

  it('independent peoples claim nothing, and nobody claims the land they live on', () => {
    const { settle, become, pass, region, owned, within } = land();
    settle(0, HERE, { tier: 'village' });
    settle(null, EAST, { tier: 'village' });
    become('tribe');
    pass(SLOW);
    expect(region(EAST)).toMatchObject({ owner: null, claims: [] });
    expect(owned()).toEqual(within(1).filter((id) => id !== EAST));
  });
});

describe('how fast', () => {
  it('sooner where people work than elsewhere', () => {
    const { settle, become, pass, owned, region } = land({}, { [EAST]: ['berries'] });
    settle(0, HERE, {
      tier: 'village',
      jobs: [{ kind: 'gather', resource: 'berries', workers: 3 }],
    });
    become('tribe');
    pass(FAST - 1);
    expect(owned()).toEqual([HERE]);
    pass(1);
    expect(owned()).toEqual(sorted([HERE, EAST]));
    expect(claimStrength(region(WEST), 0)).toBe(FAST * perDay);
    pass(SLOW - FAST - 1);
    expect(owned()).toHaveLength(2);
    pass(1);
    expect(owned()).toHaveLength(7);
  });

  it('what lies there but is not gathered, or is used up, does not count as work', () => {
    const { world, settle, become, pass, region } = land(
      { [EAST]: 'hills', [WEST]: 'hills' },
      { [EAST]: ['stone'], [WEST]: ['berries', 'stone'] },
    );
    settle(0, HERE, {
      tier: 'village',
      jobs: [{ kind: 'gather', resource: 'stone', workers: 3 }],
    });
    become('tribe');
    for (const deposit of world.deposits) if (deposit.region === EAST) deposit.left = fx(0);
    pass(1);
    expect(claimStrength(region(EAST), 0)).toBe(perDay);
    expect(claimStrength(region(WEST), 0)).toBe(workedPerDay);
  });

  it('a field counts as work, and only for who farms', () => {
    const { settle, become, pass, region } = land();
    const home = settle(0, HERE, { tier: 'village' });
    become('tribe');
    region(EAST).farmed = true;
    pass(1);
    expect(claimStrength(region(EAST), 0)).toBe(perDay);
    home.jobs = [{ kind: 'gather', resource: 'grain', workers: 5 }];
    pass(1);
    expect(claimStrength(region(EAST), 0)).toBe(perDay + workedPerDay);
  });

  it('twice as fast toward an order, and no further than it reaches', () => {
    const { settle, become, pass, region, owned, within } = land();
    settle(0, HERE, { tier: 'village' });
    become('tribe');
    pass(1, at(12, 5));
    expect(claimStrength(region(EAST), 0)).toBe(2 * perDay);
    expect(claimStrength(region(WEST), 0)).toBe(perDay);
    pass(SLOW, at(12, 5));
    expect(owned()).toEqual(within(1));
  });

  it('two places near the same land do not make it grow faster', () => {
    const { settle, become, pass, region } = land();
    settle(0, HERE, { tier: 'village' });
    settle(0, at(7, 5), { tier: 'village' });
    become('tribe');
    pass(1);
    expect(claimStrength(region(at(6, 5)), 0)).toBe(perDay);
  });
});

describe('what cannot be claimed', () => {
  it('water, while mountains can', () => {
    const { settle, become, pass, owned, within } = land({ [EAST]: 'sea', [WEST]: 'mountain' });
    settle(0, HERE, { tier: 'village' });
    become('tribe');
    pass(SLOW);
    expect(owned()).toEqual(within(1).filter((id) => id !== EAST));
  });

  it('land under the fog, seen before or never', () => {
    const { settle, become, pass, region, owned, within } = land();
    settle(0, HERE, { tier: 'village' });
    become('tribe');
    region(EAST).fog[0] = FOG.unknown;
    region(WEST).fog[0] = FOG.seen;
    pass(200);
    expect(owned()).toEqual(within(1).filter((id) => id !== EAST && id !== WEST));
    expect([region(EAST).claims, region(WEST).claims]).toEqual([[], []]);
  });

  it('land that somebody holds, above all where they live', () => {
    const { settle, become, pass, region, owned } = land();
    settle(1, EAST, { tier: 'camp' });
    region(WEST).owner = 1;
    settle(0, HERE, { tier: 'town' });
    become('tribe');
    pass(200);
    expect(owned(1)).toEqual(sorted([EAST, WEST]));
    expect(region(EAST).claims).toEqual([{ civ: 1, strength: FULL }]);
    expect(region(WEST).claims).toEqual([]);
  });
});

describe('two peoples beside each other', () => {
  const between = at(7, 5);
  const both = (first: 0 | 1) => {
    const { world, settle, become, pass, region } = land();
    for (const civ of [first, 1 - first]) {
      settle(civ, civ === 0 ? HERE : at(9, 5), { tier: 'town' });
      become('tribe', civ);
    }
    return { world, pass, region };
  };

  it('what both claim stays nobody’s, and the rest is theirs', () => {
    const { world, pass, region } = both(0);
    pass(200);
    expect(region(between)).toMatchObject({
      owner: null,
      claims: [
        { civ: 0, strength: FULL },
        { civ: 1, strength: FULL },
      ],
    });
    for (const { id, owner } of world.regions) {
      const mine = away(id, HERE) <= 2;
      const theirs = away(id, at(9, 5)) <= 2;
      expect(owner, `${id}`).toBe(mine === theirs ? null : mine ? 0 : 1);
    }
  });

  it('comes out the same whoever settled first', () => {
    const owners = (first: 0 | 1) => {
      const { world, pass } = both(first);
      pass(40);
      return world.regions.map(({ owner, claims }) => ({ owner, claims }));
    };
    expect(owners(1)).toEqual(owners(0));
  });

  it('whoever has the land already keeps it', () => {
    const { settle, become, pass, region } = land();
    settle(0, HERE, { tier: 'town' });
    settle(1, at(9, 5), { tier: 'town' });
    become('tribe');
    pass(SLOW);
    expect(region(between).owner).toBe(0);
    become('tribe', 1);
    pass(200);
    expect(region(between)).toMatchObject({ owner: 0, claims: [{ civ: 0 }] });
  });
});

describe('spreading, once there are borders', () => {
  const crowded = { tier: 'village', people: fx(101) } as const;

  it('a band still takes free land', () => {
    const { world, settle } = land();
    const home = settle(0, HERE, crowded);
    expect(stateIn(world, home, data)).toBe('spreading');
    expect(spreadChoices(world, home, data)).toHaveLength(6);
  });

  it('a tribe only what is its own, so it waits for its first claim', () => {
    const { world, settle, become, pass, region } = land({}, { [EAST]: ['berries'] });
    const jobs = [{ kind: 'gather' as const, resource: 'berries', workers: 3 }];
    const home = settle(0, HERE, { ...crowded, jobs });
    become('tribe');
    expect(stateIn(world, home, data)).toBe('border');
    expect(spreadChoices(world, home, data)).toEqual([]);
    pass(FAST);
    expect(stateIn(world, home, data)).toBe('spreading');
    expect(spreadChoices(world, home, data).map(({ region }) => region)).toEqual([EAST]);
    setClaim(region(EAST), 1, fx(1));
    expect(stateIn(world, home, data)).toBe('border');
  });

  it('with nothing around it that can ever be its own, no land is free', () => {
    const sea = Object.fromEntries(neighbourIds(SIZE, HERE).map((id) => [id, 'sea' as const]));
    const { world, settle, become } = land(sea);
    const home = settle(0, HERE, crowded);
    become('tribe');
    expect(stateIn(world, home, data)).toBe('land');
  });
});

describe('in a game', () => {
  const quiet = withoutDisasters(data);
  const play = (world: World, days: number): void => {
    for (let i = 0; i < days * TICKS_PER_DAY; i++) step(world, quiet);
  };

  it('a village that became a tribe gets a border, also when it was saved on the way', () => {
    const world = startGame({ seed: 3, civilisations: 1, size: 'small' }, data);
    const [home] = world.settlements;
    const [people] = world.civilisations;
    if (!home || !people) throw new Error('nobody');
    Object.assign(home, { tier: 'village', people: fx(60) });
    play(world, 5);
    const owned = (): number[] =>
      world.regions.flatMap(({ id, owner }) => (owner === 0 ? [id] : []));
    expect(owned()).toEqual(home.regions);
    people.stage = 'tribe';
    play(world, 10);
    const again = deserialize(serialize(world));
    for (const each of [world, again]) play(each, SLOW);
    const dry = neighbourIds(world.size, home.regions[0] ?? 0).filter((id) => {
      const region = world.regions[id];
      return region && !isWater(region);
    });
    expect(owned()).toEqual(sorted([...home.regions, ...dry]));
    expect(hashWorld(again)).toBe(hashWorld(world));
  });
});
