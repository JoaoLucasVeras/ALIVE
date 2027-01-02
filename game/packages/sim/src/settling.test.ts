import type { GameData, Terrain } from '@alive/data';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { cellToId, distance, idToCell } from '@alive/hex';
import type { Temperature } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { fx, mul, toNumber } from './fx.ts';
import { hashWorld } from './hash-world.ts';
import { FOG } from './region.ts';
import { deserialize, serialize } from './save/index.ts';
import { createSettlement } from './settlement.ts';
import { foodToCarry, newPlaces, sendSettlers } from './settling.ts';
import { updateSight } from './sight.ts';
import { step, TICKS_PER_DAY } from './step.ts';
import { amountOf, createStore, putIn } from './store.ts';
import type { System } from './system.ts';
import { moveMovers } from './systems/movers.ts';
import type { World } from './world.ts';
import { createWorld } from './world.ts';
import { coverLand } from './spreading.ts';

const data: GameData = loadGameData(gameData);
const { people: GROUP, regionsApart, foodDays, mostDays } = data.defaults.settlers;
const SIZE = { cols: 25, rows: 25 };
const at = (col: number, row: number): number => cellToId(SIZE, { col, row });
const HERE = at(12, 12);
const WALK_ONLY: readonly System[] = [
  { name: 'movers', every: 'tick', run: moveMovers },
  { name: 'sight', every: 'day', run: updateSight },
];
const away = (id: number, from = HERE): number =>
  distance(idToCell(SIZE, from), idToCell(SIZE, id));

interface Ground {
  terrain?: Terrain;
  resources?: string[];
  temperature?: Temperature;
}
/** A village of 70 in the middle of a land its people knows, all plains with food but for what is given. */
function land(ground: (id: number) => Ground = () => ({})) {
  const world = createWorld({ seed: 1, civilisations: 2 }, data, {
    size: SIZE,
    regions: Array.from({ length: SIZE.cols * SIZE.rows }, (_, id) => {
      const { terrain = 'plains', temperature = 'mild', resources } = ground(id);
      return {
        ...{ id, ...idToCell(SIZE, id), mix: [{ terrain, share: fx(1) }] },
        ...{ temperature, rainfall: 'medium', rivers: [], coast: false, site: null },
        resources: resources ?? ['berries', 'game', 'wood'],
      };
    }),
    ...{ overseas: [], starts: [], independents: [], unfair: false },
  });
  const home = {
    ...createSettlement(0, 0, HERE),
    ...{ tier: 'village' as const, people: fx(70), store: 0, name: 'Ashvale' },
  };
  const store = createStore(0);
  putIn(store, 'berries', fx(300));
  putIn(store, 'game', fx(100));
  world.stores.push(store);
  world.settlements.push(home);
  coverLand(world, home, HERE, data);
  for (const { fog } of world.regions) fog[0] = FOG.seen;
  updateSight(world, data);
  return { world, home, store };
}
const choices = (world: World, toward?: number) =>
  newPlaces(world, { civ: 0, from: HERE }, data, toward);
function walk(world: World, days = 60, each: () => void = () => undefined): void {
  for (let i = 0; i < days * TICKS_PER_DAY && world.movers.length > 0; i++) {
    step(world, data, [], WALK_ONLY);
    each();
  }
}

describe('land for a new place', () => {
  it('is at least four regions from the other places of the people, and not too long a walk', () => {
    const { world } = land();
    const all = choices(world);
    expect(Math.min(...all.map(({ region }) => away(region)))).toBe(regionsApart);
    expect(Math.max(...all.map(({ days }) => days))).toBeLessThanOrEqual(mostDays);
    expect(all.length).toBeGreaterThan(50);
    // Nearer land comes first where all else is the same.
    expect(away(all[0]?.region ?? HERE)).toBe(regionsApart);
  });

  it('has enough kinds of food, and wood makes it better', () => {
    const foodOnly = at(12, 7);
    const { world } = land((id) => ({
      resources:
        away(id, foodOnly) <= 1
          ? ['berries', 'game']
          : away(id, at(12, 17)) <= 1
            ? ['berries', 'game', 'wood']
            : ['berries'],
    }));
    const all = choices(world);
    const near = (id: number): boolean => away(id, foodOnly) <= 3 || away(id, at(12, 17)) <= 3;
    expect(all.length).toBeGreaterThan(0);
    expect(all.every(({ region }) => near(region))).toBe(true);
    expect(away(all[0]?.region ?? HERE, at(12, 17))).toBeLessThanOrEqual(3);
  });

  it('is free, known, dry and not a mountain', () => {
    const { world } = land((id) => {
      const { col, row } = idToCell(SIZE, id);
      if (row < 9) return { terrain: 'lake' };
      return col < 9 ? { terrain: 'mountain' } : {};
    });
    for (const region of world.regions) {
      if (region.col > 16) region.fog[0] = FOG.unknown;
      if (region.row > 16) {
        region.owner = 1;
        region.fog[0] = FOG.visible;
      }
    }
    const found = choices(world).map(({ region }) => idToCell(SIZE, region));
    for (const { col, row } of found) {
      expect([row >= 9, row <= 16, col >= 9, col <= 16]).toEqual([true, true, true, true]);
    }
  });

  it('is cold only for those who know hide working', () => {
    const { world } = land((id) => (away(id) > 2 ? { temperature: 'cold' } : {}));
    expect(choices(world)).toEqual([]);
    world.civilisations[0]?.technologies.push('hide_working');
    expect(choices(world).length).toBeGreaterThan(50);
  });

  it('lies on the side where the player wants to go', () => {
    for (const toward of [at(24, 12), at(0, 12), at(12, 0)]) {
      const [best] = choices(land().world, toward);
      expect(away(best?.region ?? HERE, toward)).toBeLessThan(away(HERE, toward));
    }
  });
});

function leave(ground?: (id: number) => Ground) {
  const all = land(ground);
  const [goal] = choices(all.world);
  if (!goal) throw new Error('no land');
  expect(sendSettlers(all.world, all.home, goal, 'priority', data)).toBe(true);
  return { ...all, goal };
}

describe('settlers', () => {
  it('leave home with their food, and found a camp with what is left of it', () => {
    const { world, home, store, goal } = leave();
    const carried = foodToCarry(goal.days, data);
    expect(home.people).toBe(fx(70 - GROUP));
    expect(amountOf(store, 'berries') + amountOf(store, 'game')).toBe(fx(400) - carried);
    // Some of each kind.
    expect(amountOf(store, 'game')).toBeLessThan(fx(100));
    walk(world);
    const camp = world.settlements[1];
    expect(camp).toMatchObject({ id: 1, civ: 0, tier: 'camp', people: fx(GROUP), store: 1 });
    expect(camp?.regions).toEqual([goal.region]);
    expect(world.regions[goal.region]?.owner).toBe(0);
    expect((world.tick - 1) / TICKS_PER_DAY).toBe(goal.days);
    const left = world.stores[1]?.goods.reduce((sum, { amount }) => sum + toNumber(amount), 0) ?? 0;
    const meal = toNumber(mul(fx(GROUP), data.defaults.people.foodPerDay));
    expect(left / meal).toBeCloseTo(foodDays, 1);
  });

  it('give their place a name that no other place of theirs has', () => {
    const { world, goal } = leave();
    walk(world);
    const [, camp] = world.settlements;
    expect(camp?.name).toMatch(/^[A-Z][a-z]+$/);
    const next = choices(world).find(({ region }) => region !== goal.region);
    if (!next || !world.settlements[0]) throw new Error('no more land');
    sendSettlers(world, world.settlements[0], next, 'priority', data);
    walk(world);
    expect(new Set(world.settlements.map(({ name }) => name)).size).toBe(3);
  });

  it('look for other land when somebody was faster', () => {
    const { world, goal } = leave();
    let taken = false;
    walk(world, 60, () => {
      const land = world.regions[goal.region];
      if (!land || taken || away(world.movers[0]?.region ?? HERE, goal.region) > 1) return;
      land.owner = 1;
      taken = true;
    });
    const [, camp] = world.settlements;
    expect(camp?.regions[0]).not.toBe(goal.region);
    expect(camp?.people).toBe(fx(GROUP));
    expect(away(camp?.regions[0] ?? HERE)).toBeGreaterThanOrEqual(regionsApart);
  });

  it('come home when there is no free land left, with the food they still have', () => {
    const { world, home, store } = leave();
    const before = amountOf(store, 'berries');
    for (const region of world.regions) if (region.id !== HERE) region.owner = 1;
    for (const { fog } of world.regions) fog[0] = FOG.visible;
    const seeAll: readonly System[] = WALK_ONLY.slice(0, 1);
    for (let i = 0; i < 60 * TICKS_PER_DAY && world.movers.length > 0; i++) {
      step(world, data, [], seeAll);
    }
    expect(world.settlements).toHaveLength(1);
    expect(home.people).toBe(fx(70));
    expect(amountOf(store, 'berries')).toBeGreaterThan(before);
  });

  it('go on the same after a save in the middle of the way', () => {
    const { world } = leave();
    for (let i = 0; i < 3 * TICKS_PER_DAY + 3; i++) step(world, data, [], WALK_ONLY);
    expect(world.movers).toHaveLength(1);
    const again = deserialize(serialize(world));
    walk(world);
    walk(again);
    expect(again.settlements).toHaveLength(2);
    expect(hashWorld(again)).toBe(hashWorld(world));
  });

  it('see new land as they go, like scouts', () => {
    const { world, goal } = leave();
    for (const { id, fog } of world.regions) if (id !== goal.region) fog[0] = FOG.unknown;
    step(world, data, [], WALK_ONLY);
    const seen = (): number => world.regions.filter(({ fog }) => fog[0] !== FOG.unknown).length;
    const before = seen();
    walk(world, 5);
    expect(seen()).toBeGreaterThan(before);
  });
});
