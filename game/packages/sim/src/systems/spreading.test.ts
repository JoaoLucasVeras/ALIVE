import type { GameData, Terrain } from '@alive/data';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { cellToId, distance, idToCell, neighbourIds } from '@alive/hex';
import type { GameMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { depositsIn } from '../deposit.ts';
import { farmlandOf } from '../farms.ts';
import { fx, toNumber } from '../fx.ts';
import { hashWorld } from '../hash-world.ts';
import { knowledgeOf } from '../knowledge.ts';
import { setClaim } from '../region.ts';
import { deserialize, serialize } from '../save/index.ts';
import type { Settlement } from '../settlement.ts';
import { createSettlement } from '../settlement.ts';
import { coverLand, emptyRegions, isCrowded, spreadChoices, stateIn } from '../spreading.ts';
import { startGame } from '../start-game.ts';
import { step, TICKS_PER_DAY } from '../step.ts';
import { withoutDisasters } from '../test-people.ts';
import type { World } from '../world.ts';
import { createWorld } from '../world.ts';
import { updatePopulation } from './population.ts';
import { spreadPlaces } from './spreading.ts';
import { growTiers } from './tiers.ts';

const data = loadGameData(gameData);
const { days: DAYS } = data.defaults.spreading;
const SIZE = { cols: 11, rows: 11 };
const at = (col: number, row: number): number => cellToId(SIZE, { col, row });
const HERE = at(5, 5);
const [EAST, SOUTH_EAST, SOUTH_WEST, WEST, NORTH_WEST, NORTH_EAST] = neighbourIds(SIZE, HERE) as [
  ...[number, number, number, number, number, number],
];

/** A place in the middle of a small land, all plains but for what is given by region. */
function place(change: Partial<Settlement> = {}, ground: Record<number, Terrain> = {}) {
  const map: GameMap = {
    size: SIZE,
    regions: Array.from({ length: SIZE.cols * SIZE.rows }, (_, id) => ({
      ...{ id, ...idToCell(SIZE, id), mix: [{ terrain: ground[id] ?? 'plains', share: fx(1) }] },
      ...{ temperature: 'mild', rainfall: 'medium', rivers: [], coast: false, site: null },
      resources: ground[id] === 'forest' ? ['wood'] : [],
    })),
    ...{ overseas: [], starts: [], independents: [], unfair: false },
  };
  // So that a sea needs no coasts here.
  for (const land of map.regions) {
    land.coast =
      land.mix[0]?.terrain !== 'sea' &&
      neighbourIds(SIZE, land.id).some((id) => ground[id] === 'sea');
  }
  const world = createWorld({ seed: 1, civilisations: 2 }, data, map);
  const home: Settlement = {
    ...createSettlement(0, 0, HERE),
    ...{ tier: 'village', people: fx(101), ...change },
  };
  world.settlements.push(home);
  for (const id of home.regions) coverLand(world, home, id, data);
  const pass = (days = 1): void => {
    for (let i = 0; i < days; i++) spreadPlaces(world, data);
  };
  const best = (toward?: number): number | undefined =>
    spreadChoices(world, home, data, toward)[0]?.region;
  const points = (id: number, toward?: number): number | undefined =>
    spreadChoices(world, home, data, toward).find(({ region }) => region === id)?.points;
  const region = (id: number) => {
    const found = world.regions[id];
    if (!found) throw new Error(`no region ${id}`);
    return found;
  };
  return { world, home, pass, best, points, region, state: () => stateIn(world, home, data) };
}

describe('when a place spreads', () => {
  it('takes one more region after ten days with more than a hundred people', () => {
    const { world, home, pass, region } = place();
    pass(DAYS - 1);
    expect([home.regions, home.spreadDays]).toEqual([[HERE], DAYS - 1]);
    pass();
    expect([home.regions.length, home.regions[0], home.spreadDays]).toEqual([2, HERE, 0]);
    expect(region(home.regions[1] ?? 0).owner).toBe(0);
    expect(world.regions.filter(({ owner }) => owner === 0)).toHaveLength(2);
  });

  it('but not with a hundred', () => {
    const { home, pass, state } = place({ people: fx(100.999) });
    pass(100);
    expect([home.regions, home.spreadDays, state()]).toEqual([[HERE], 0, 'room']);
  });

  it('stops the work when there is room again', () => {
    const { home, pass } = place();
    pass(5);
    home.people = fx(99);
    pass();
    home.people = fx(101);
    pass(DAYS - 1);
    expect(home.regions).toEqual([HERE]);
  });

  // The table in section 3 of docs/SETTLEMENT_DESIGN.md.
  it.each([
    ['camp', 500, 1],
    ['village', 100, 1],
    ['village', 101, 2],
    ['village', 500, 2],
    ['town', 200, 2],
    ['town', 201, 3],
    ['town', 301, 4],
    ['town', 900, 4],
  ] as const)('a %s of %i people covers %i', (tier, people, regions) => {
    const { home, pass } = place({ tier, people: fx(people) });
    pass(100);
    expect(home.regions).toHaveLength(regions);
  });
});

describe('which region it takes', () => {
  it('the easiest ground, then the lower number', () => {
    const around = [EAST, SOUTH_EAST, SOUTH_WEST, WEST, NORTH_WEST, NORTH_EAST];
    const hills = Object.fromEntries(around.map((id) => [id, 'hills' as const]));
    expect(place({}, hills).best()).toBe(NORTH_WEST);
    expect(place({}, { ...hills, [EAST]: 'forest' }).best()).toBe(EAST);
    expect(place({}, { ...hills, [EAST]: 'forest', [WEST]: 'plains' }).best()).toBe(WEST);
  });

  it('has a point for a river or the coast, and one for each side it touches', () => {
    const { region, points, home } = place({ tier: 'town' });
    expect(points(EAST)).toBe(3);
    region(EAST).rivers = [0];
    expect(points(EAST)).toBe(4);
    region(WEST).coast = true;
    expect(points(WEST)).toBe(4);
    home.regions.push(NORTH_EAST);
    expect(points(EAST)).toBe(5);
  });

  it('has a point less for a step further out', () => {
    const { home, points } = place({ tier: 'town' });
    home.regions.push(EAST);
    // Plains that touch one region of the place.
    expect(points(at(7, 5))).toBe(2);
    expect(points(WEST)).toBe(3);
  });

  it('has a point less where people farm or cut wood', () => {
    const { world, region, points } = place({}, { [WEST]: 'forest' });
    region(EAST).farmed = true;
    region(SOUTH_EAST).fertility = fx(0.9);
    expect([points(EAST), points(SOUTH_EAST), points(SOUTH_WEST)]).toEqual([2, 2, 3]);
    expect(points(WEST)).toBe(2);
    const [wood] = depositsIn(world, WEST);
    if (wood) wood.left = fx(1);
    expect(points(WEST)).toBe(1);
  });

  it('has three more in the direction of an order, near or far', () => {
    const { best, points } = place();
    expect(best()).toBe(NORTH_WEST);
    expect(best(SOUTH_WEST)).toBe(SOUTH_WEST);
    expect([points(EAST, at(9, 5)), points(WEST, at(9, 5))]).toEqual([6, 3]);
  });

  it('never water, mountains, or land of another place, people or claim', () => {
    const { world, region, points, state, home } = place({}, { [EAST]: 'mountain', [WEST]: 'sea' });
    world.settlements.push(createSettlement(1, 0, SOUTH_EAST));
    region(SOUTH_WEST).owner = 1;
    setClaim(region(NORTH_WEST), 1, fx(1));
    expect([EAST, WEST, SOUTH_EAST, SOUTH_WEST, NORTH_WEST].map((id) => points(id))).toEqual(
      Array(5).fill(undefined),
    );
    expect([points(NORTH_EAST), state()]).toEqual([3, 'spreading']);
    region(NORTH_EAST).owner = 1;
    expect(state()).toBe('land');
    setClaim(region(NORTH_WEST), 1, fx(0));
    setClaim(region(NORTH_WEST), 0, fx(1));
    expect([state(), home.regions]).toEqual(['spreading', [HERE]]);
  });

  it('goes to the place with the lower number when two want the same', () => {
    const ground = Object.fromEntries(
      Array.from({ length: SIZE.cols * SIZE.rows }, (_, id) => [id, 'mountain' as const]),
    );
    const FAR = at(7, 5);
    for (const id of [HERE, EAST, FAR]) Object.assign(ground, { [id]: 'plains' });
    const { world, home, pass } = place({}, ground as Record<number, Terrain>);
    const other = { ...createSettlement(1, 1, FAR), tier: 'village', people: fx(150) } as const;
    world.settlements.push({ ...other });
    pass(2 * DAYS);
    expect(home.regions).toEqual([HERE, EAST]);
    expect(world.settlements[1]?.regions).toEqual([FAR]);
  });
});

describe('what covering land does', () => {
  it('leaves half of its forest, also half of what people have left of it', () => {
    const { world, region } = place({}, { [EAST]: 'forest' });
    const [wood] = depositsIn(world, EAST);
    if (!wood) throw new Error('no wood');
    wood.left = fx(600);
    coverLand(world, { civ: 0 }, EAST, data);
    expect([wood.size, wood.left, region(EAST).owner]).toEqual([fx(500), fx(300), 0]);
  });

  it('leaves half of a harvest, so people farm beside their homes where they can', () => {
    const grain = data.resources.find(({ id }) => id === 'grain');
    if (!grain) throw new Error('no grain');
    const { world, home } = place();
    const knows = knowledgeOf(['agriculture'], data);
    const fields = (land: number[]) => farmlandOf(world, home, land, grain, knows, data);
    expect(fields([HERE])).toEqual([{ region: HERE, fertility: fx(0.5) }]);
    expect(fields([HERE, EAST])).toEqual([{ region: EAST, fertility: fx(1) }]);
  });

  it('does nothing to a quarry', () => {
    const { world } = place();
    world.deposits = [{ id: 0, region: EAST, resource: 'stone', left: fx(900), size: fx(2000) }];
    coverLand(world, { civ: 0 }, EAST, data);
    expect(world.deposits[0]).toMatchObject({ left: fx(900), size: fx(2000) });
  });
});

describe('a crowded place', () => {
  const born = (change: Partial<Settlement>, ground?: Record<number, Terrain>): number => {
    const houses = Array<string>(400).fill('house');
    const { world, home } = place({ foodGroups: ['staple'], buildings: houses, ...change }, ground);
    const before = home.people;
    updatePopulation(world, data);
    return home.people - before;
  };
  const sea = Object.fromEntries(neighbourIds(SIZE, HERE).map((id) => [id, 'sea' as const]));

  it('grows half as fast: as large as its tier gets, or with no free land', () => {
    expect(born({ people: fx(200) })).toBe(1000);
    expect(born({ people: fx(200), tier: 'camp' })).toBe(500);
    expect(born({ people: fx(200) }, sea)).toBe(500);
  });

  it('but not with room, nor while a region is on its way', () => {
    expect(born({ people: fx(100) }, sea)).toBe(500);
    expect(born({ people: fx(120), spreadDays: 3 })).toBe(600);
  });

  it('says why', () => {
    expect(place({ tier: 'camp' }).state()).toBe('tier');
    expect(place({}, sea).state()).toBe('land');
    const city = { tier: 'city', people: fx(701) } as const;
    const all = [HERE, EAST, SOUTH_EAST, SOUTH_WEST, WEST, NORTH_WEST, NORTH_EAST];
    expect(place({ ...city, regions: all }).state()).toBe('largest');
    expect(isCrowded('largest')).toBe(true);
  });
});

describe('after a famine', () => {
  it('a place keeps its land, its newest regions stand empty, and they fill first', () => {
    const regions = [HERE, EAST, SOUTH_EAST];
    const { home, pass, state } = place({ tier: 'town', people: fx(90), regions });
    expect(emptyRegions(home, data)).toEqual([EAST, SOUTH_EAST]);
    pass(50);
    expect([home.regions, state()]).toEqual([regions, 'room']);
    home.people = fx(150);
    expect(emptyRegions(home, data)).toEqual([SOUTH_EAST]);
    home.people = fx(300);
    pass(50);
    expect([emptyRegions(home, data), home.regions]).toEqual([[], regions]);
    home.people = fx(301);
    pass(DAYS);
    expect(home.regions).toHaveLength(4);
  });
});

/** Every tier has what it needs but people, and cities are built, as in the note. */
const AS_IN_THE_NOTE: GameData = {
  ...data,
  tiers: [...data.tiers, { ...data.tiers[0], id: 'city', people: 400, regions: 7 }].map((row) => ({
    ...(row as GameData['tiers'][number]),
    ...{ buildings: [], foodDays: 0, besideOwned: 0, era: null, roles: 0 },
  })),
};

// Section 9 of docs/SETTLEMENT_DESIGN.md, on land of the same kind as the three places there.
describe('the worked examples', () => {
  const CLIFFS: Record<number, Terrain> = {};
  for (let id = 0; id < SIZE.cols * SIZE.rows; id++) {
    const { col } = idToCell(SIZE, id);
    if (col !== 5) CLIFFS[id] = col < 5 ? 'sea' : 'mountain';
    else CLIFFS[id] = 'hills';
  }
  function grow(ground: Record<number, Terrain>, rival = false) {
    const houses = Array<string>(400).fill('house');
    const start = { tier: 'camp', people: fx(10), foodGroups: ['staple'], buildings: houses };
    const { world, home } = place(start as Partial<Settlement>, ground);
    if (rival) for (const land of world.regions) if (land.col > 6) land.owner = 1;
    const when: Record<string, number> = {};
    const note = (what: string, so: boolean, day: number): void => {
      if (so) when[what] ??= day;
    };
    for (let day = 1; home.people < fx(900) && day < 2000; day++) {
      updatePopulation(world, AS_IN_THE_NOTE);
      growTiers(world, AS_IN_THE_NOTE);
      const before = home.regions.length;
      spreadPlaces(world, AS_IN_THE_NOTE);
      expect(home.regions.length - before).toBeLessThanOrEqual(1);
      for (const tier of ['village', 'town', 'city']) note(tier, home.tier === tier, day);
      for (const n of [2, 4, 7]) note(`${n} regions`, home.regions.length === n, day);
      note('crowded', isCrowded(stateIn(world, home, AS_IN_THE_NOTE)), day);
      note('900 people', home.people >= fx(900), day);
    }
    const centre = idToCell(SIZE, HERE);
    for (const id of home.regions) {
      expect(distance(centre, idToCell(SIZE, id))).toBeLessThanOrEqual(2);
    }
    return { when, home, world };
  }
  /**
   * The days of the model behind the note. It counted only whole people when they have children, and the
   * game counts parts of them too, so the game is a few days ahead.
   */
  const SAME = { village: 331, '2 regions': 482, town: 553, '4 regions': 702, city: 750 };
  function expectDays(when: Record<string, number>, note: Record<string, number>): void {
    expect(Object.keys(when).sort()).toEqual(Object.keys(note).sort());
    for (const [what, day] of Object.entries(note)) {
      expect((when[what] ?? 0) / day, what).toBeGreaterThan(0.97);
      expect((when[what] ?? 0) / day, what).toBeLessThanOrEqual(1);
    }
  }

  it('an open valley', () => {
    const { when, home } = grow({});
    expectDays(when, { ...SAME, '7 regions': 841, crowded: 862, '900 people': 963 });
    expect(home.regions).toHaveLength(7);
  });

  it('between cliffs', () => {
    const { when, home } = grow(CLIFFS);
    expect(home.regions).toHaveLength(5);
    expectDays(when, { ...SAME, crowded: 795, '900 people': 1029 });
  });

  it('beside a rival', () => {
    const { when, home, world } = grow({}, true);
    expectDays(when, { ...SAME, '7 regions': 841, crowded: 862, '900 people': 963 });
    expect(home.regions.every((id) => (world.regions[id]?.col ?? 9) <= 6)).toBe(true);
  });

  it('a year without food, and the years after it', () => {
    const { world, home } = grow({});
    Object.assign(home, { people: fx(720), foodGroups: [] });
    for (let day = 1; day <= 60; day++) {
      home.hungryDays = day;
      updatePopulation(world, AS_IN_THE_NOTE);
      spreadPlaces(world, AS_IN_THE_NOTE);
    }
    expect(Math.round(toNumber(home.people))).toBe(414);
    expect([home.tier, home.regions.length]).toEqual(['city', 7]);
    expect(emptyRegions(home, AS_IN_THE_NOTE)).toHaveLength(2);
    Object.assign(home, { hungryDays: 0, foodGroups: ['staple'] });
    let days = 0;
    for (; home.people < fx(720); days++) updatePopulation(world, AS_IN_THE_NOTE);
    expect(Math.round(days / 60)).toBe(2);
  });
});

describe('in a game', () => {
  const quiet = withoutDisasters(data);
  const play = (world: World, days: number): void => {
    for (let i = 0; i < days * TICKS_PER_DAY; i++) step(world, quiet);
  };

  it('a camp grows into a village on two regions by itself, also when it was saved on the way', () => {
    const world = startGame({ seed: 3, civilisations: 1, size: 'small' }, data);
    const [home] = world.settlements;
    play(world, 360);
    while ((home?.spreadDays ?? 0) < 4 && world.tick < 9000) play(world, 1);
    expect(home?.spreadDays).toBe(4);
    const again = deserialize(serialize(world));
    for (const each of [world, again]) play(each, 20);
    expect(home?.regions).toHaveLength(2);
    expect(toNumber(home?.people ?? fx(0))).toBeGreaterThan(100);
    expect(hashWorld(again)).toBe(hashWorld(world));
  });
});
