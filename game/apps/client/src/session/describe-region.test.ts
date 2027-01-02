import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import type { World } from '@alive/sim';
import {
  canFind,
  createWorld,
  depositsIn,
  FOG,
  fx,
  placeFirstCamps,
  setClaim,
  toNumber,
} from '@alive/sim';
import { beforeEach, describe, expect, it } from 'vitest';
import { describeRegion, percentages } from './describe-region.ts';
import { viewWorld } from './player-view.ts';

const data = loadGameData(gameData);
const names = new Map(data.resources.map(({ id, name }) => [id, name]));
let world: World;
let home: number;
beforeEach(() => {
  world = createWorld({ seed: 7, civilisations: 3, size: 'small' }, data);
  placeFirstCamps(world, data);
  home = world.starts[0] ?? -1;
});
const tell = (id: number) => describeRegion(viewWorld(world, 0, data), id, 'Ashvale');
const regionOf = (id: number) => {
  const region = world.regions[id];
  if (!region) throw new Error(`No region ${id}`);
  return region;
};

describe('what the player reads about a region', () => {
  it('is right for every region of a world, its deposits included', () => {
    // All of it in sight, and then what is on the screen is compared with the world itself.
    for (const region of world.regions) region.fog[0] = FOG.visible;
    const view = viewWorld(world, 0, data);
    const people = world.civilisations[0];
    if (!people) throw new Error('No people');
    let deposits = 0;
    for (const { id, resources, mix, rivers, coast, owner, site } of world.regions) {
      const told = describeRegion(view, id, 'Ashvale');
      const found = resources.filter((resource) => canFind(people, resource, data));
      expect(told?.resources.map(({ name }) => name).sort()).toEqual(
        found.map((resource) => names.get(resource)).sort(),
      );
      for (const { resource, left, size } of depositsIn(world, id)) {
        const line = told?.resources.find(({ name }) => name === names.get(resource));
        if (!found.includes(resource)) expect(line).toBeUndefined();
        else expect(line).toMatchObject({ left: toNumber(left), size: toNumber(size) });
        deposits += 1;
      }
      expect(told?.ground).toHaveLength(mix.length);
      expect(told?.ground.reduce((sum, { percent }) => sum + percent, 0)).toBe(100);
      expect(told?.beside).toEqual([
        ...(rivers.length ? ['River'] : []),
        ...(coast ? ['Coast'] : []),
      ]);
      expect(told?.site === undefined).toBe(site === null);
      expect(told?.owner?.civ ?? null).toBe(owner);
    }
    expect(deposits).toBeGreaterThan(500);
  });

  it('says whose land it is, and what is left of what runs out', () => {
    expect(tell(home)).toMatchObject({
      known: 'now',
      owner: { civ: 0, name: 'Ashvale', you: true },
      claims: [],
    });
    const wood = world.deposits.find(
      ({ region, resource }) => resource === 'wood' && regionOf(region).fog[0] === FOG.visible,
    );
    if (!wood) throw new Error('No wood in sight');
    wood.left = fx(250.9);
    const line = tell(wood.region)?.resources.find(({ name }) => name === 'Wood');
    expect(line).toEqual({ name: 'Wood', left: 250, size: 1000 });
  });

  it('shows how far each claim is, and never makes up a name', () => {
    const { full } = data.defaults.claims;
    const free = world.regions.find(({ id, fog }) => id !== home && fog[0] === FOG.visible);
    if (!free) throw new Error('No free land in sight');
    setClaim(free, 0, fx(toNumber(full) / 2));
    const you = { civ: 0, name: 'Ashvale', you: true };
    expect(tell(free.id)).toMatchObject({ owner: null, claims: [{ by: you, percent: 50 }] });
    setClaim(free, 2, full);
    expect(tell(free.id)?.claims).toEqual([
      { by: you, percent: 50 },
      { by: { civ: 2, name: 'Another people', you: false }, percent: 100 },
    ]);
  });

  it('gives percentages that add up to 100', () => {
    expect(percentages([9, 15])).toEqual([38, 62]);
    expect(percentages([1, 1, 1])).toEqual([34, 33, 33]);
    expect(percentages([])).toEqual([]);
  });

  it('keeps ore secret until the people can find it', () => {
    const vein = world.deposits.find(({ resource }) => resource === 'copper_ore');
    if (!vein) throw new Error('No copper');
    regionOf(vein.region).fog[0] = FOG.visible;
    const seesIt = () => tell(vein.region)?.resources.some(({ name }) => name === 'Copper ore');
    expect(seesIt()).toBe(false);
    world.civilisations[0]?.technologies.push('prospecting');
    expect(seesIt()).toBe(true);
  });

  it('says only the land of what is remembered, and nothing of what was never seen', () => {
    setClaim(regionOf(home), 1, fx(5));
    regionOf(home).fog[0] = FOG.seen;
    const told = tell(home);
    expect(told?.known).toBe('before');
    expect(told).not.toHaveProperty('owner');
    expect(told).not.toHaveProperty('claims');
    expect(told?.ground.length).toBeGreaterThan(0);
    for (const line of told?.resources ?? []) expect(Object.keys(line)).toEqual(['name']);

    regionOf(home).fog[0] = FOG.unknown;
    expect(tell(home)).toEqual({
      id: home,
      known: 'never',
      ground: [],
      beside: [],
      resources: [],
    });
    expect(tell(-1)).toBeUndefined();
    expect(tell(world.regions.length)).toBeUndefined();
  });
});
