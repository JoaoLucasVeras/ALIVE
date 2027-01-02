import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { neighbourIds } from '@alive/hex';
import type { Terrain } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import type { FocusLevel, LifeChoice } from '../guidance.ts';
import { fx, toNumber } from '../fx.ts';
import { hashWorld } from '../hash-world.ts';
import { rolesOfLand, strengthsOf } from '../roles.ts';
import { deserialize, serialize } from '../save/index.ts';
import type { Settlement } from '../settlement.ts';
import { createSettlement } from '../settlement.ts';
import { startGame } from '../start-game.ts';
import { step, TICKS_PER_DAY } from '../step.ts';
import { openStore } from '../storage.ts';
import { amountOf, putIn } from '../store.ts';
import { withoutDisasters } from '../test-people.ts';
import { workedLand } from '../worked-land.ts';
import type { World } from '../world.ts';
import { construct } from './construction.ts';
import { gather } from './gathering.ts';
import { updatePopulation } from './population.ts';
import { growTiers } from './tiers.ts';

const data = loadGameData(gameData);
const YEAR = data.defaults.time.daysPerYear;

/** A camp in a new world, as it is just before it can become a village, on land of one kind. */
function camp(change: Partial<Settlement> = {}, food = 300, ground: Terrain = 'plains') {
  const world = startGame({ seed: 3, civilisations: 1, size: 'small' }, data);
  const [home] = world.settlements;
  const [civ] = world.civilisations;
  if (!home || !civ) throw new Error('no camp');
  Object.assign(home, { people: fx(50), buildings: ['storehouse'], ...change });
  civ.technologies.push('agriculture');
  const cover = (terrain: Terrain): void => {
    for (const id of workedLand(world, home, data)) {
      const land = world.regions[id];
      if (land) Object.assign(land, { mix: [{ terrain, share: fx(1) }], rivers: [] });
    }
  };
  cover(ground);
  const store = openStore(world, home);
  putIn(store, 'wild_grain', fx(food));
  const pass = (days = 1): void => {
    for (let i = 0; i < days; i++) growTiers(world, data);
  };
  const technology = (level: FocusLevel): void => void (civ.focus.technology = level);
  return { world, home, civ, store, pass, technology, cover };
}

describe('a camp becomes a village', () => {
  // Fifty people eat 20 a day, so a season takes 300.
  it.each([
    ['with everything', {}, 300, 'village'],
    ['not with 49 people', { people: fx(49.999) }, 300, 'camp'],
    ['not without a storehouse', { buildings: ['house'] }, 300, 'camp'],
    ['not with food for less than a season', {}, 299.9, 'camp'],
  ] as const)('%s', (_, change, food, tier) => {
    const { home, pass } = camp({ ...change } as Partial<Settlement>, food);
    pass();
    expect(home.tier).toBe(tier);
  });

  it('counts everybody who eats from the same store', () => {
    const { world, home, pass } = camp();
    const other = createSettlement(1, 0, neighbourIds(world.size, home.regions[0] ?? 0)[0] ?? 0);
    world.settlements.push({ ...other, people: fx(10), store: home.store });
    pass();
    expect(home.tier).toBe('camp');
  });

  it('and never goes back', () => {
    const { world, home, pass } = camp();
    pass();
    Object.assign(home, { people: fx(3), buildings: [] });
    world.stores[0]?.goods.splice(0);
    pass(100);
    expect(home.tier).toBe('village');
  });

  it('but an independent people stays as it is', () => {
    const { home, pass } = camp({ civ: null });
    pass();
    expect([home.tier, home.roles]).toEqual(['camp', []]);
  });
});

describe('a village becomes a town', () => {
  /** With a market, land beside it, a Bronze technology and people. Or without one of these. */
  function village(without?: 'people' | 'market' | 'land' | 'technology') {
    const all = camp({ tier: 'village', people: fx(without === 'people' ? 149 : 150) });
    const { world, home, civ } = all;
    if (without !== 'market') home.buildings.push('market');
    const beside = world.regions[neighbourIds(world.size, home.regions[0] ?? 0)[0] ?? 0];
    if (without !== 'land' && beside) beside.owner = 0;
    if (without !== 'technology') civ.technologies.push('pottery');
    all.pass();
    return all;
  }

  it('with everything, and then has a second role', () => {
    const { home, pass, cover } = village();
    expect(home.tier).toBe('town');
    cover('forest');
    pass(2);
    expect(home.roles).toEqual(['farming', 'timber']);
  });
  it.each(['people', 'market', 'land', 'technology'] as const)('not without %s', (what) => {
    expect(village(what).home.tier).toBe('village');
  });
  it('and not yet a city, which needs landmarks', () => {
    const { home, pass } = village();
    home.people = fx(5000);
    pass(5);
    expect(home.tier).toBe('town');
  });
});

describe('the role of a village', () => {
  it.each([
    ['plains', 'farming'],
    ['forest', 'timber'],
    ['hills', 'mining'],
    ['mountain', 'mining'],
    ['desert', 'learning'],
  ] as const)('in %s is %s', (ground, role) => {
    const { home, pass } = camp({}, 300, ground);
    pass();
    expect(home.roles).toEqual([role]);
  });

  it('is not farming for people who cannot farm', () => {
    const { home, civ, pass } = camp();
    civ.technologies = [];
    pass();
    expect(home.roles).toEqual(['learning']);
  });

  it('weighs all the land where its people gather, rivers too', () => {
    const { world, home, civ } = camp();
    for (const id of workedLand(world, home, data)) {
      const land = world.regions[id];
      const mix = [
        { terrain: 'plains', share: fx(0.5) },
        { terrain: 'forest', share: fx(0.3) },
        { terrain: 'hills', share: fx(0.2) },
      ] as const;
      if (land) Object.assign(land, { mix, rivers: [0] });
    }
    // Hills count three times and forest twice, so the two are equal, and then go by name.
    expect(rolesOfLand(world, civ, home, data)).toEqual([
      { role: 'farming', points: fx(0.6) },
      { role: 'mining', points: fx(0.6) },
      { role: 'timber', points: fx(0.6) },
    ]);
  });

  it('is learning where technology is High', () => {
    const { home, pass, technology } = camp();
    technology('high');
    pass();
    expect([home.roles, home.newRole]).toEqual([['learning'], null]);
  });

  it('never changes with the land alone', () => {
    const { home, pass, cover } = camp();
    pass();
    cover('forest');
    pass(2 * YEAR);
    expect([home.roles, home.newRole]).toEqual([['farming'], null]);
  });
});

describe('another role', () => {
  it('takes a year, and the old one counts until then', () => {
    const { home, pass, technology } = camp();
    pass();
    technology('high');
    pass();
    expect(home.newRole).toEqual({ from: 'farming', to: 'learning', days: YEAR });
    pass(YEAR - 1);
    expect([home.roles, home.newRole?.days]).toEqual([['farming'], 1]);
    pass();
    expect([home.roles, home.newRole]).toEqual([['learning'], null]);
    technology('low');
    pass(YEAR + 1);
    expect(home.roles).toEqual(['farming']);
  });

  it('is given up when the priority goes back in time, and begins anew after that', () => {
    const { home, pass, technology } = camp();
    pass();
    technology('high');
    pass(YEAR - 5);
    technology('normal');
    pass();
    expect([home.roles, home.newRole]).toEqual([['farming'], null]);
    technology('high');
    pass();
    expect(home.newRole?.days).toBe(YEAR);
  });

  it('changes only the second role of a town', () => {
    const { home, pass, technology } = camp({ tier: 'town', roles: ['farming', 'timber'] });
    technology('high');
    pass(YEAR + 1);
    expect(home.roles).toEqual(['farming', 'learning']);
  });
});

describe('what a role gives', () => {
  it('follows the design data, and two roles go together', () => {
    const { work, building, growth, research } = strengthsOf(
      { roles: ['farming', 'timber'] },
      data,
    );
    expect(['berries', 'grain', 'wood', 'stone'].map((id) => toNumber(work(id)))).toEqual([
      1.25, 1.25, 1.25, 1,
    ]);
    expect([building, growth, research].map(toNumber)).toEqual([1.25, 1.25, 1]);
    expect(toNumber(strengthsOf({ roles: ['learning'] }, data).research)).toBe(1.5);
    expect(toNumber(strengthsOf({ roles: ['mining'] }, data).work('copper_ore'))).toBe(1.25);
  });

  const with25 = (usual: number, now: number): void => expect(now / usual).toBeCloseTo(1.25, 2);

  it('more wood from the same work', () => {
    const wood = (roles: string[]): number => {
      const { world, home, store } = camp({ roles });
      home.jobs = [{ kind: 'gather', resource: 'wood', workers: 10 }];
      const [region = 0] = home.regions;
      const deposit = world.deposits[0];
      if (!deposit) throw new Error('no deposit');
      world.deposits = [{ ...deposit, region, resource: 'wood', left: fx(900), size: fx(900) }];
      gather(world, data);
      return amountOf(store, 'wood');
    };
    expect(wood([])).toBeGreaterThan(0);
    with25(wood([]), wood(['timber']));
  });

  it('buildings that stand sooner', () => {
    const built = (roles: string[]): number => {
      const site = { building: 'storehouse', work: fx(0), stopped: null };
      const { world, home, store } = camp({ roles, sites: [site] });
      putIn(store, 'wood', fx(20));
      home.jobs = [{ kind: 'build', workers: 2 }];
      construct(world, data);
      return home.sites[0]?.work ?? 0;
    };
    expect(built([])).toBe(fx(2));
    with25(built([]), built(['timber']));
  });

  it('more births', () => {
    const born = (roles: string[]): number => {
      const buildings = Array.from({ length: 20 }, () => 'house');
      const { world, home } = camp({ roles, buildings, foodGroups: ['staple'] });
      updatePopulation(world, data);
      return home.people - fx(50);
    };
    with25(born([]), born(['farming']));
  });
});

describe('in a game', () => {
  const calm = withoutDisasters(data);
  const play = (
    world: World,
    days: number,
    until: (world: World) => boolean = () => false,
  ): number => {
    for (let day = 0; day < days; day++) {
      if (until(world)) return day;
      for (let tick = 0; tick < TICKS_PER_DAY; tick++) step(world, calm);
    }
    return days;
  };
  const isVillage = ({ settlements }: World): boolean => settlements[0]?.tier === 'village';

  // People who eat freely want food for only 4 days, and have to save up for this.
  it.each([0, 1, 2] as LifeChoice[])('a camp becomes a village with food choice %i', (food) => {
    const openings = [{ wayOfLife: { food } }];
    const world = startGame({ seed: 1, civilisations: 1, size: 'small', openings }, calm);
    expect(play(world, 6 * YEAR, isVillage)).toBeLessThan(6 * YEAR);
    expect(world.settlements[0]?.roles).toHaveLength(1);
  });

  it('goes on the same after it was saved in the middle of a change', () => {
    const { world, pass, technology } = camp();
    pass();
    technology('high');
    play(world, 10);
    expect(world.settlements[0]?.newRole).not.toBeNull();
    const again = deserialize(serialize(world));
    play(world, 20);
    play(again, 20);
    expect(hashWorld(again)).toBe(hashWorld(world));
    // The same on every computer. Change this on purpose only.
    expect(hashWorld(world)).toBe('c44319b4cdcfcf54');
  });
});
