import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { fx } from '@alive/data/fx';
import type { World } from '@alive/sim';
import { createWorld, FOG, placeFirstCamps } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { viewWorld } from '../session/player-view.ts';
import { knownMap } from './known-map.ts';
import { wholeLand } from './whole-land.ts';

const data = loadGameData(gameData);
function begun(): World {
  const world = createWorld({ seed: 7, civilisations: 1, size: 'small' }, data);
  placeFirstCamps(world, data);
  return world;
}

describe('the map of what a people knows', () => {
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

  it('adds land once it is seen, and keeps the objects of land that did not change', () => {
    const world = begun();
    const view = viewWorld(world, 0, data);
    const before = knownMap(view, 'Ashvale').regions;
    const id = world.regions.findIndex(({ fog }) => fog[0] === FOG.unknown);
    const region = world.regions[id];
    if (region) region.fog[0] = FOG.seen;
    const seen = viewWorld(world, 0, data).regions[id] ?? null;
    const regions = view.regions.map((old, i) => (i === id ? seen : old));
    const after = knownMap({ ...view, regions }, 'Ashvale').regions;
    expect(after[id]).toMatchObject({ fog: 'dimmed' });
    expect(after[id]?.terrain).toBeDefined();
    expect(after.filter((next, i) => next.fog !== 'hidden' && next === before[i])).toHaveLength(19);
  });
});
