import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { fx } from '@alive/data/fx';
import { cellToId, idToCell, neighbourIds } from '@alive/hex';
import { isWater } from '@alive/mapgen';
import type { World } from '@alive/sim';
import { buildRoad, createWorld, cutRoad, FOG, placeFirstCamps } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { viewWorld } from '../session/player-view.ts';
import { KnownMap, knownMap } from './known-map.ts';
import { wholeLand } from './whole-land.ts';

const data = loadGameData(gameData);
function begun(): World {
  const world = createWorld({ seed: 7, civilisations: 1, size: 'small' }, data);
  placeFirstCamps(world, data);
  return world;
}

describe('the map of what a people knows', () => {
  it('has the roads of the world, and keeps them the same until one is built or cut', () => {
    const world = begun();
    const known = new KnownMap(viewWorld(world, 0, data), 'Ashvale');
    expect(known.map.roadLinks).toEqual([]);
    const home = world.settlements[0]?.regions[0] ?? 0;
    const next = neighbourIds(world.size, home).find((id) => {
      const region = world.regions[id];
      return region && !isWater(region);
    });
    if (next === undefined) throw new Error('No land beside the camp');
    buildRoad(world, home, next);
    const built = known.update(viewWorld(world, 0, data));
    expect(built?.roadLinks?.map(({ from, to }) => [from, to])).toEqual([
      [home, next].sort((a, b) => a - b).map((id) => idToCell(world.size, id)),
    ]);
    world.tick += 1;
    expect(known.update(viewWorld(world, 0, data))).toBeUndefined();
    cutRoad(world, home, next);
    expect(known.update(viewWorld(world, 0, data))?.roadLinks).toEqual([]);
  });

  it('has the road that people are laying, as far as it has come', () => {
    const world = begun();
    const known = new KnownMap(viewWorld(world, 0, data), 'Ashvale');
    const [home] = world.settlements;
    if (!home) throw new Error('no home');
    const way = [home.regions[0] ?? 0];
    while (way.length < 4) {
      const next = neighbourIds(world.size, way.at(-1) ?? 0).find((id) => {
        const region = world.regions[id];
        return region && !isWater(region) && !way.includes(id);
      });
      if (next === undefined) throw new Error('No land there');
      way.push(next);
    }
    buildRoad(world, way[0] ?? 0, way[1] ?? 0);
    const half = fx(data.defaults.roads.workPerRegion / 2000);
    home.road = { to: 1, way, laid: 1, work: half };
    const links = known.update(viewWorld(world, 0, data))?.roadLinks ?? [];
    const doneTo = (i: number): number | undefined | string => {
      const ends = [way[i], way[i + 1]].sort((a = 0, b = 0) => a - b);
      const link = links.find(
        ({ from, to }) =>
          cellToId(world.size, from) === ends[0] && cellToId(world.size, to) === ends[1],
      );
      return link ? (link.done ?? 'ready') : undefined;
    };
    expect([0, 1, 2].map(doneTo)).toEqual(['ready', 0.5, 0]);
    expect(links.map(({ id }) => id)).toEqual(links.map(({ id }) => id).sort((a, b) => a - b));
  });

  it('has the jobs of today, how warm the land is, and the wheel once it is known', () => {
    const world = begun();
    const known = new KnownMap(viewWorld(world, 0, data), 'Ashvale');
    expect([known.map.homes[0]?.jobs, known.map.wheel]).toEqual([[], false]);
    const id = world.settlements[0]?.regions[0] ?? 0;
    expect(known.map.regions[id]?.climate).toBe(world.regions[id]?.temperature);
    const jobs = [{ kind: 'gather', resource: 'wood', workers: 4 } as const];
    if (world.settlements[0]) world.settlements[0].jobs = jobs;
    expect(known.update(viewWorld(world, 0, data))?.homes[0]?.jobs).toEqual(jobs);
    world.civilisations[0]?.technologies.push('the_wheel');
    expect(known.update(viewWorld(world, 0, data))?.wheel).toBe(true);
  });

  it('has nothing of land it has never seen, not even its ground or rivers', () => {
    const world = begun();
    const { regions } = knownMap(viewWorld(world, 0, data), 'Ashvale');
    const hidden = regions.filter(({ fog }) => fog === 'hidden');
    expect(regions.length - hidden.length).toBe(19);
    for (const region of hidden) {
      expect(Object.keys(region).sort()).toEqual(['cell', 'fog', 'owner']);
    }
  });

  it('shows the same land as the whole map does', () => {
    const world = begun();
    const known = knownMap(viewWorld(world, 0, data), 'Ashvale').regions;
    const whole = wholeLand(7, { size: 'small' }).regions;
    known.forEach((region, id) => {
      if (region.fog === 'hidden') return;
      const { cell, terrain, patches, rivers } = region;
      expect(whole[id]).toMatchObject({ cell, terrain, patches, rivers });
    });
  });

  it('gives the whole mix of a region, adding up with its main ground to one', () => {
    for (const { patches = [] } of wholeLand(7, { size: 'small' }).regions) {
      const rest = 1 - patches.reduce((sum, { share }) => sum + share, 0);
      for (const { share } of patches) expect(share).toBeLessThanOrEqual(rest);
    }
  });

  it('says how much wood is left where somebody sees it today', () => {
    const world = begun();
    const deposit = world.deposits.find(
      ({ region, resource }) =>
        resource === 'wood' && world.regions[region]?.fog[0] === FOG.visible,
    );
    if (!deposit) throw new Error('No forest near this camp');
    deposit.left = fx(250);
    const wood = (): number | undefined =>
      knownMap(viewWorld(world, 0, data), 'Ashvale').regions[deposit.region]?.wood;
    expect(wood()).toBe(0.25);
    const region = world.regions[deposit.region];
    if (region) region.fog[0] = FOG.seen;
    expect(wood()).toBeUndefined();
  });

  it('adds land once it is seen, and keeps the objects of everything that did not change', () => {
    const world = begun();
    const view = viewWorld(world, 0, data);
    const known = new KnownMap(view, 'Ashvale');
    const before = known.map;
    const id = world.regions.findIndex(({ fog }) => fog[0] === FOG.unknown);
    const region = world.regions[id];
    if (region) region.fog[0] = FOG.seen;
    const after = known.update(viewWorld(world, 0, data));
    expect(after).toBe(known.map);
    expect(after?.regions[id]).toMatchObject({ fog: 'dimmed' });
    expect(after?.regions[id]?.terrain).toBeDefined();
    expect(after?.regions.filter((next, i) => next !== before.regions[i])).toHaveLength(1);
    expect(after?.homes).toBe(before.homes);
    expect(after).toEqual(knownMap(viewWorld(world, 0, data), 'Ashvale'));
  });

  it('gives no new map when nothing on it looks different', () => {
    const world = begun();
    const known = new KnownMap(viewWorld(world, 0, data), 'Ashvale');
    const [home] = world.settlements;
    if (home) home.people = fx(10.4);
    expect(known.update(viewWorld(world, 0, data))).toBeUndefined();
  });

  it('shows what was built, and keeps the list while only the people change', () => {
    const world = begun();
    const known = new KnownMap(viewWorld(world, 0, data), 'Ashvale');
    const [home] = world.settlements;
    if (!home) throw new Error('No camp');
    home.buildings.push('house');
    const built = known.update(viewWorld(world, 0, data))?.homes[0];
    expect(built?.buildings).toEqual(['house']);
    home.people = fx(14);
    const grown = known.update(viewWorld(world, 0, data))?.homes[0];
    expect(grown?.people).toBe(14);
    expect(grown?.buildings).toBe(built?.buildings);
  });

  it('shows whole people, the tier and the size of a home as they change, and no new land', () => {
    const world = begun();
    const known = new KnownMap(viewWorld(world, 0, data), 'Ashvale');
    const { regions } = known.map;
    const [home] = world.settlements;
    if (!home) throw new Error('No camp');
    home.people = fx(63.9);
    home.tier = 'village';
    const map = known.update(viewWorld(world, 0, data));
    expect(map?.homes).toMatchObject([{ name: 'Ashvale', people: 63, tier: 'village' }]);
    expect(map?.homes[0]?.first).toBe(true);
    expect(map?.regions).toBe(regions);
  });

  it('covers all the land of a place, with a street, and says which part is empty', () => {
    const world = begun();
    const known = new KnownMap(viewWorld(world, 0, data), 'Ashvale');
    const [home] = world.settlements;
    if (!home) throw new Error('No camp');
    const [middle = 0] = home.regions;
    const next = neighbourIds(world.size, middle).find((id) => {
      const region = world.regions[id];
      return region && !isWater(region);
    });
    if (next === undefined) throw new Error('No land beside the camp');
    home.tier = 'village';
    home.people = fx(120);
    home.buildings = new Array<string>(25).fill('house');
    home.regions.push(next);
    const map = known.update(viewWorld(world, 0, data));
    expect(map?.homes[0]?.more).toEqual([{ cell: idToCell(world.size, next), after: 22 }]);
    expect(map?.homes[0]?.empty ?? 0).toBe(0);
    expect(map?.roadLinks?.map(({ id }) => id)).toEqual([-1 - next]);
    home.people = fx(60);
    expect(known.update(viewWorld(world, 0, data))?.homes[0]?.empty).toBe(1);
  });
});
