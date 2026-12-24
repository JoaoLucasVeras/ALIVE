import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { distance } from '@alive/hex';
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { placeFirstCamps } from './first-camps.ts';
import { fx } from './fx.ts';
import { hashWorld } from './hash-world.ts';
import { FOG } from './region.ts';
import { loadWorld, saveWorld } from './save/index.ts';
import { step } from './step.ts';
import type { World } from './world.ts';
import { createWorld } from './world.ts';

const data = loadGameData(gameData);
function begun(seed = 7, civilisations = 3): World {
  const world = createWorld({ seed, civilisations, size: 'small' }, data);
  placeFirstCamps(world, data);
  return world;
}

describe('the first camps', () => {
  it('gives every people one camp of ten where it begins, on its own land', () => {
    const { settlements, starts, regions } = begun();
    expect(settlements).toHaveLength(3);
    settlements.forEach((camp, id) => {
      expect(camp).toMatchObject({ id, civ: id, tier: 'camp', people: fx(10) });
      expect(camp.regions).toEqual([starts[id]]);
    });
    const owned = regions.filter(({ owner }) => owner !== null);
    expect(owned.map(({ id, owner }) => [id, owner])).toEqual(
      starts.map((start, civ) => [start, civ]).sort(([a = 0], [b = 0]) => a - b),
    );
  });

  it('lets each people see the land around its camp at once, and nothing further', () => {
    const { regions, starts, settlements } = begun();
    for (const { civ } of settlements) {
      const home = regions[starts[civ ?? 0] ?? 0];
      if (!home) throw new Error('no home');
      for (const region of regions) {
        const near = distance(region, home) <= data.defaults.sight.settlement;
        expect(region.fog[civ ?? 0]).toBe(near ? FOG.visible : FOG.unknown);
      }
    }
  });

  it('changes nothing about what is seen when the first day comes', () => {
    const world = begun();
    const before = world.regions.map(({ fog }) => [...fog]);
    step(world, data);
    expect(world.regions.map(({ fog }) => fog)).toEqual(before);
  });

  it('gives the same world for the same number, on every computer', async () => {
    expect(hashWorld(begun())).toBe(hashWorld(begun()));
    expect(hashWorld(begun(8))).not.toBe(hashWorld(begun(7)));
    expect(hashWorld(begun())).toBe('5a8d0dc1e104d8e2');
    const back = await loadWorld(await saveWorld(begun(), data), data);
    expect(hashWorld(back)).toBe(hashWorld(begun()));
  });

  it('refuses a world that has begun, and does nothing on a map without starts', () => {
    expect(() => placeFirstCamps(begun(), data)).toThrow('new world');
    const played = createWorld({ seed: 1, civilisations: 1 }, data, testMap());
    step(played, data);
    expect(() => placeFirstCamps(played, data)).toThrow('new world');
    const bare = createWorld({ seed: 1, civilisations: 1 }, data, { ...testMap(), starts: [] });
    placeFirstCamps(bare, data);
    expect(bare.settlements).toEqual([]);
  });
});
