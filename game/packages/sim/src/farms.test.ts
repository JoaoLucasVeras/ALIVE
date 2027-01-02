import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import type { Terrain } from '@alive/data';
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { farmlandOf, fieldsOf } from './farms.ts';
import { fx } from './fx.ts';
import { knowledgeOf } from './knowledge.ts';
import { createSettlement } from './settlement.ts';
import { amountOf, createStore } from './store.ts';
import { gather } from './systems/gathering.ts';
import { createWorld } from './world.ts';

const data = loadGameData(gameData);
const CAMP = 44;
const HERE = 45;
const THERE = 46;
const grain = data.resources.find(({ id }) => id === 'grain');
if (!grain) throw new Error('no grain');

/** A place beside two regions of these grounds, with so many farms and people to work them. */
function place(grounds: [Terrain, Terrain], farms: number, workers: number, clears = false) {
  const map = testMap();
  [HERE, THERE].forEach((id, i) => {
    const land = map.regions[id];
    if (!land) return;
    land.mix = [{ terrain: grounds[i] ?? 'plains', share: fx(1) }];
    land.resources = grounds[i] === 'forest' ? ['wood'] : [];
  });
  const world = createWorld({ seed: 1, civilisations: 1 }, data, map);
  for (const region of world.regions) {
    if (region.id === HERE || region.id === THERE) [region.fertility, region.fog] = [fx(1), [2]];
    // So that nobody works anywhere else.
    else region.mix = [{ terrain: 'hills', share: fx(1) }];
  }
  const home = {
    ...createSettlement(0, 0, CAMP),
    store: 0,
    buildings: Array.from({ length: farms }, () => 'farm'),
    jobs: [{ kind: 'gather' as const, resource: 'grain', workers }],
  };
  world.settlements.push(home);
  const store = createStore(0);
  world.stores.push(store);
  const known = ['agriculture', ...(clears ? ['slash_and_burn'] : [])];
  world.civilisations[0]?.technologies.push(...known);
  const fertility = () => [HERE, THERE].map((id) => world.regions[id]?.fertility ?? fx(0));
  const wood = () => world.deposits.filter(({ resource }) => resource === 'wood');
  return { world, home, fertility, wood, held: () => amountOf(store, 'grain'), known };
}

describe('a farm', () => {
  it('feeds more than foraging does, with five people on it', () => {
    const { world, held } = place(['plains', 'plains'], 1, 5);
    gather(world, data);
    expect(held()).toBe(fx(10));
  });

  it('has no work for a sixth, and a second farm has', () => {
    const one = place(['plains', 'plains'], 1, 6);
    gather(one.world, data);
    expect(one.held()).toBe(fx(10));
    const two = place(['plains', 'plains'], 2, 6);
    gather(two.world, data);
    expect(two.held()).toBe(fx(12));
  });

  it('is needed for grain, and so is knowing how', () => {
    const none = place(['plains', 'plains'], 0, 5);
    gather(none.world, data);
    expect(none.held()).toBe(0);
    const { world, held } = place(['plains', 'plains'], 1, 5);
    for (const people of world.civilisations) people.technologies = [];
    gather(world, data);
    expect(held()).toBe(0);
  });

  it('tires the soil, and brings less on tired soil', () => {
    const { world, fertility, held } = place(['plains', 'hills'], 1, 5);
    gather(world, data);
    expect(fertility()[0]).toBeLessThan(fx(1));
    const first = held();
    gather(world, data);
    expect(held() - first).toBeLessThan(first);
  });

  it('works where the soil is best, each on land of its own', () => {
    const { world, home, known } = place(['plains', 'plains'], 3, 15);
    const there = world.regions[HERE];
    if (there) there.fertility = fx(0.5);
    const fields = fieldsOf(world, home, [HERE, THERE], grain, knowledgeOf(known, data), data);
    expect(fields.map(({ region }) => region)).toEqual([THERE, HERE, THERE]);
  });
});

describe('land for farms', () => {
  const land = (...args: Parameters<typeof place>): number[] => {
    const { world, home, known } = place(...args);
    return farmlandOf(world, home, [HERE, THERE], grain, knowledgeOf(known, data), data).map(
      ({ region }) => region,
    );
  };

  it('is plains', () => {
    expect(land(['hills', 'plains'], 1, 5)).toEqual([THERE]);
    expect(land(['forest', 'hills'], 1, 5)).toEqual([]);
  });

  it('can be made of a forest with slash-and-burn, but only without plains', () => {
    expect(land(['forest', 'hills'], 1, 5, true)).toEqual([HERE]);
    expect(land(['forest', 'plains'], 1, 5, true)).toEqual([THERE]);
  });

  it('costs the forest for good', () => {
    const { world, wood, held } = place(['forest', 'hills'], 1, 5, true);
    expect(wood().some(({ region, left }) => region === HERE && left > 0)).toBe(true);
    gather(world, data);
    expect(held()).toBe(fx(10));
    const cleared = wood().filter(({ region }) => region === HERE);
    expect(cleared.every(({ left, size }) => left === 0 && size === 0)).toBe(true);
  });
});
