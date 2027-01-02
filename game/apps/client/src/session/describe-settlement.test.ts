import type { Settlement, World } from '@alive/sim';
import {
  amountOf,
  buildRoad,
  createSettlement,
  fx,
  openStore,
  planBuilding,
  putIn,
  startGame,
  step,
  TICKS_PER_DAY,
} from '@alive/sim';
import { neighbourIds } from '@alive/hex';
import { isWater } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { DESIGN as data } from './design-data.ts';
import { describeSettlement } from './describe-settlement.ts';
import { viewWorld } from './player-view.ts';

function camp(held: Record<string, number> = {}, change: Partial<Settlement> = {}) {
  const world = startGame({ seed: 33, civilisations: 1, size: 'small' }, data);
  const [home] = world.settlements;
  if (!home) throw new Error('no camp');
  const store = openStore(world, home);
  for (const [good, amount] of Object.entries(held)) putIn(store, good, fx(amount));
  Object.assign(home, change);
  return { world, home, store };
}
function show(world: World, at = 0) {
  const view = { ...viewWorld(world, 0, data), speed: 1 as const };
  const place = view.settlements[at];
  if (!place) throw new Error('no place');
  return describeSettlement(view, place, 'Ashvale');
}

describe('the next tier', () => {
  it('ticks off what a camp has for a village', () => {
    // Ten people eat 4 a day, so 15 days take 60.
    const { world, home, store } = camp({ berries: 59 });
    const done = () => show(world).next?.needs.map((need) => need.done);
    expect(show(world).next).toMatchObject({ tier: 'Village', people: 50 });
    expect(done()).toEqual([false, false]);
    putIn(store, 'game', fx(1));
    expect(done()).toEqual([false, true]);
    home.buildings = ['storehouse'];
    expect(done()).toEqual([true, true]);
  });

  it('ticks off what a village has for a town', () => {
    const { world, home } = camp({}, { tier: 'village' });
    const done = () => show(world).next?.needs.map((need) => need.done);
    expect(done()).toEqual([false, false, false]);
    const beside = neighbourIds(world.size, home.regions[0] ?? 0)[0] ?? 0;
    const land = world.regions[beside];
    if (land) land.owner = 0;
    expect(done()).toEqual([false, true, false]);
    world.civilisations[0]?.technologies.push('pottery');
    home.buildings = ['market'];
    expect(done()).toEqual([true, true, true]);
  });
});

describe('what a place is good at', () => {
  const shown = (change: Partial<Settlement>, high = false) => {
    const { world } = camp({}, change);
    const [civ] = world.civilisations;
    if (civ && high) civ.focus.technology = 'high';
    const { roles, roleChange } = show(world);
    return { roles, roleChange };
  };

  it('is nothing for a camp', () => {
    expect(shown({})).toEqual({ roles: [], roleChange: undefined });
  });

  it.each([
    [
      'farming',
      'Food work brings 25% more, and 25% more children are born. The plains around it suit this.',
    ],
    ['mining', 'Work on stone and ore brings 25% more. The hills around it suit this.'],
    [
      'timber',
      'Cutting wood brings 25% more, and building goes 25% faster. The forests around it suit this.',
    ],
    ['learning', 'Its people find out 50% more. The land around it suits nothing better.'],
  ])('says what %s gives, and why', (role, words) => {
    const name = role.charAt(0).toUpperCase() + role.slice(1);
    expect(shown({ tier: 'village', roles: [role] }).roles).toEqual([{ name, words }]);
  });

  it('says how long a change still takes, and why', () => {
    const roles = ['farming'];
    const newRole = { from: 'farming', to: 'learning', days: 43 };
    expect(shown({ tier: 'village', roles, newRole }, true).roleChange).toBe(
      'Technology is High, so it changes to learning in 43 days.',
    );
    const back = { from: 'learning', to: 'farming', days: 1 };
    expect(shown({ tier: 'village', roles: ['learning'], newRole: back })).toEqual({
      roles: [{ name: 'Learning', words: 'Its people find out 50% more.' }],
      roleChange: 'Technology is not High any more, so it changes to farming in 1 day.',
    });
  });
});

describe('food', () => {
  it('says how long it lasts for everybody who shares it', () => {
    const { world, home } = camp({ berries: 40, wood: 30 });
    expect(show(world).food).toMatchObject({ days: 10, hungry: false });
    expect(show(world).food).not.toHaveProperty('words');
    const region = world.regions.find(({ id }) => id !== home.regions[0])?.id ?? 0;
    world.settlements.push({
      ...createSettlement(1, 0, region),
      people: fx(30),
      store: home.store,
    });
    expect(show(world).food?.days).toBe(2.5);
  });

  it('names the groups that were really eaten', () => {
    const { world } = camp({ berries: 40, game: 40 });
    for (let i = 0; i < TICKS_PER_DAY; i++) step(world, data);
    const { food } = show(world);
    expect(food?.groups.map(({ eaten }) => eaten)).toEqual([false, true, true]);
    expect(food?.words).toBe('A varied diet: your people grow 15% faster.');
  });

  it.each([
    [1, 'Not enough to eat for 1 day. After 5 days people die.'],
    [5, 'Not enough to eat for 5 days. After 5 days people die.'],
    [6, 'Not enough to eat for 6 days. People are dying.'],
  ])('warns after %i hungry days', (hungryDays, words) => {
    const { world } = camp({}, { hungryDays });
    expect(show(world).food).toMatchObject({ days: 0, hungry: true, words });
  });
});

describe('homes and buildings', () => {
  it('says when every home is full', () => {
    const { world, home } = camp();
    const full = 'The first tents are full, so nobody can be born.';
    expect(show(world).homes).toEqual({ room: 10, full: true, words: full });
    home.buildings = ['house', 'house', 'storehouse'];
    const words = '2 houses and the first tents.';
    expect(show(world).homes).toEqual({ room: 20, full: false, words });
  });

  it('shows how far a building is, what comes next and what one waits for', () => {
    const { world, home } = camp();
    for (const id of ['house', 'farm', 'market']) planBuilding(home, id);
    const [house, , market] = home.sites;
    if (house) house.work = fx(1.5);
    if (market) market.stopped = { why: 'materials', missing: [['bricks', 'planks'], ['wood']] };
    expect(show(world).sites).toEqual([
      { name: 'House', done: 0.5 },
      { name: 'Farm', done: 0 },
      { name: 'Market', done: 0, waitsFor: 'bricks or planks and wood' },
    ]);
  });
});

describe('work', () => {
  it('counts everybody, the largest job first', () => {
    const { world } = camp(
      {},
      {
        people: fx(20.9),
        jobs: [
          { kind: 'gather', resource: 'wild_grain', workers: 2 },
          { kind: 'gather', resource: 'wood', workers: 5 },
          { kind: 'craft', recipe: 'flint_tools', workers: 1 },
          { kind: 'haul', workers: 1 },
        ],
      },
    );
    const { work, others } = show(world);
    expect(work).toEqual([
      { kind: 'Gathering', people: 7, parts: ['Wood 5', 'Wild grain 2'] },
      { kind: 'Crafting', people: 1, parts: ['Flint tools 1'] },
      { kind: 'Hauling', people: 1, parts: [] },
    ]);
    expect(others).toBe('8 are children and elders, and 3 have no work.');
  });
});

describe('stores', () => {
  it('has three groups, leaves out what is not there, and marks what is full', () => {
    const { world } = camp({ wood: 50, berries: 8, hides: 3, flint_tools: 2, charcoal: 4 });
    const groups = show(world).stores;
    const short = groups.map(({ name, room, goods }) => [name, room, goods.map(({ id }) => id)]);
    expect(short).toEqual([
      ['Food', 50, ['berries']],
      ['Materials', 50, ['wood', 'charcoal', 'hides']],
      ['Tools and goods', 50, ['flint_tools']],
    ]);
    const full = groups.flatMap(({ goods }) => goods.filter((good) => good.full));
    expect(full.map(({ id }) => id)).toEqual(['wood']);
  });

  it('has more room for food with baskets, and for everything with a storehouse', () => {
    const { world, home } = camp({ wood: 1, berries: 1 }, { buildings: ['storehouse'] });
    const room = () => show(world).stores.map((group) => group.room);
    expect(room()).toEqual([200, 200]);
    world.civilisations[0]?.technologies.push('basket_weaving');
    expect(room()).toEqual([300, 200]);
    home.buildings = [];
    expect(room()).toEqual([75, 50]);
  });

  it('puts every good of the game in one group', () => {
    const all = [...data.resources, ...data.goods].map(({ id }) => id);
    const { world } = camp(Object.fromEntries(all.map((id) => [id, 1])));
    const groups = show(world).stores;
    const shown = groups.flatMap(({ goods }) => goods.map(({ id }) => id));
    expect(shown.sort()).toEqual(all.sort());
    const tools = groups.find(({ name }) => name === 'Tools and goods')?.goods ?? [];
    for (const { good } of data.tools) if (good) expect(tools.map(({ id }) => id)).toContain(good);
  });

  it('says who shares it, once a road joins two places', () => {
    const { world, home, store } = camp({ wood: 9 });
    const from = home.regions[0] ?? 0;
    const to = neighbourIds(world.size, from).find((id) => {
      const land = world.regions[id];
      return land && !isWater(land);
    });
    if (to === undefined) throw new Error('an island');
    const other = { ...createSettlement(1, 0, to), name: 'Oakridge', people: fx(10) };
    world.settlements.push(other);
    putIn(openStore(world, other), 'wood', fx(7));
    expect(show(world).sharedWith).toEqual([]);
    buildRoad(world, from, to);
    for (let i = 0; i < TICKS_PER_DAY; i++) step(world, data);
    expect(show(world).sharedWith).toEqual(['Oakridge']);
    expect(show(world, 1).sharedWith).toEqual(['Ashvale']);
    expect(amountOf(world.stores[0] ?? store, 'wood')).toBe(16_000);
    expect(show(world, 1).stores).toEqual(show(world).stores);
  });
});
