import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import * as rng from '@alive/data/rng';
import { generateMap, isWater, LAND_REGIONS, mainTerrain, MapError, testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { fx } from './fx.ts';
import { hashWorld } from './hash-world.ts';
import { claimStrength, FOG, setClaim } from './region.ts';
import { createSettlement } from './settlement.ts';
import { step } from './step.ts';
import { createScout } from './mover.ts';
import type { World } from './world.ts';
import { createWorld } from './world.ts';

const data = loadGameData(gameData);
const STARTS = [44, 67, 91, 103, 74];
const newWorld = (seed = 1, civilisations = 3): World =>
  createWorld({ seed, civilisations }, data, { ...testMap(), starts: STARTS });

/** A region that is known to exist. */
function region(world: World, id: number) {
  const found = world.regions[id];
  if (!found) throw new RangeError(`No region ${id}`);
  return found;
}

describe('a new world', () => {
  it('holds every region of the map, as nature made it', () => {
    const world = newWorld();
    const map = testMap();
    expect(world.size).toEqual(map.size);
    expect(world.regions).toHaveLength(map.size.cols * map.size.rows);
    world.regions.forEach((row, id) => expect(row).toMatchObject(map.regions[id] ?? {}));
  });

  it('belongs to nobody, and nobody has seen it', () => {
    for (const row of newWorld().regions) {
      expect(row.owner).toBeNull();
      expect(row.claims).toEqual([]);
      expect(row.fog).toEqual([FOG.unknown, FOG.unknown, FOG.unknown]);
    }
  });

  it('has the peoples asked for, and no settlements yet', () => {
    const world = newWorld(1, 5);
    expect(world.civilisations.map(({ id }) => id)).toEqual([0, 1, 2, 3, 4]);
    expect(world.settlements).toEqual([]);
  });

  it('gives each people its own lists', () => {
    const [first, second] = newWorld().civilisations;
    if (first) first.focus.trade = 'high';
    expect(second?.focus.trade).toBe('normal');
  });

  it('says where each people begins, and where the independent peoples live', () => {
    const world = createWorld({ seed: 1, civilisations: 2 }, data, testMap());
    expect(world.starts).toEqual(testMap().starts.slice(0, 2));
    expect(world.independents).toEqual(testMap().independents);
  });

  it('refuses a map with too few starts, but takes one that names none', () => {
    const settings = { seed: 1, civilisations: 4 };
    expect(() => createWorld(settings, data, testMap())).toThrow('starts for 3 peoples, not 4');
    expect(createWorld(settings, data, { ...testMap(), starts: [] }).starts).toEqual([]);
  });

  it('needs at least one people', () => {
    for (const count of [0, -1, 1.5]) expect(() => newWorld(1, count)).toThrow(RangeError);
  });

  it('refuses a broken map', () => {
    const map = testMap();
    map.regions.pop();
    expect(() => createWorld({ seed: 1, civilisations: 1 }, data, map)).toThrow(MapError);
  });

  it('copies the map, so changing one world never changes another', () => {
    const map = testMap();
    const [first, second] = [1, 1].map((seed) =>
      createWorld({ seed, civilisations: 1 }, data, map),
    ) as [World, World];
    region(first, 45).mix.pop();
    region(first, 45).rivers.push(9);
    region(first, 45).resources.push('jade');
    first.starts.pop();
    first.size.cols = 1;
    expect(region(second, 45)).toMatchObject(testMap().regions[45] ?? {});
    expect(map).toEqual(testMap());
    expect(second.size).toEqual(map.size);
  });
});

describe('a generated world', () => {
  const settings = { seed: 7, civilisations: 2, size: 'small', shape: 'islands' } as const;

  it('gets its map from the seed', () => {
    const world = createWorld(settings, data);
    const map = generateMap(settings, rng.createStream(7, 'map'), data.resources);
    expect(world.size).toEqual(map.size);
    expect(world.overseas).toEqual(map.overseas);
    expect(world.starts).toEqual(map.starts);
    expect(world.independents).toEqual(map.independents);
    world.regions.forEach((row, id) => expect(row).toMatchObject(map.regions[id] ?? {}));
    expect(hashWorld(createWorld(settings, data))).toBe(hashWorld(world));
    expect(hashWorld(createWorld({ ...settings, seed: 8 }, data))).not.toBe(hashWorld(world));
  });

  it('is a medium world with one continent when nothing else is asked for', () => {
    const world = createWorld({ seed: 1, civilisations: 1 }, data);
    expect(world.regions.filter((row) => !isWater(row))).toHaveLength(LAND_REGIONS.medium);
  });

  it('uses only the luck of the map', () => {
    const { rng: luck } = createWorld(settings, data);
    const fresh = rng.createStreams(7);
    expect([luck.ai, luck.events]).toEqual([fresh.ai, fresh.events]);
  });
});

describe('the same settings give the same world', () => {
  it('the fingerprint never changes', () => {
    // Change this on purpose only, when a new world is meant to be different.
    expect(hashWorld(newWorld())).toBe('fd4c61e09784371a');
    expect(hashWorld(newWorld())).toBe(hashWorld(newWorld()));
  });

  it('another seed or number of peoples gives another fingerprint', () => {
    const prints = [newWorld(1, 3), newWorld(2, 3), newWorld(1, 4)].map(hashWorld);
    expect(new Set(prints).size).toBe(3);
  });

  it('survives being saved as text', () => {
    const world = newWorld();
    expect(hashWorld(JSON.parse(JSON.stringify(world)) as World)).toBe(hashWorld(world));
  });

  it('any change to a region changes the fingerprint', () => {
    const changes: ((world: World) => void)[] = [
      (world) => (region(world, 45).owner = 0),
      (world) => setClaim(region(world, 45), 0, fx(0.001)),
      (world) => (region(world, 45).fog[2] = FOG.seen),
      (world) => (region(world, 45).temperature = 'warm'),
      (world) => (region(world, 45).rainfall = 'dry'),
      (world) => region(world, 45).mix.reverse(),
      (world) => (region(world, 45).rivers = [0]),
      (world) => (region(world, 45).coast = !region(world, 45).coast),
      (world) => (region(world, 45).site = 'sacredGrove'),
      (world) => region(world, 45).resources.pop(),
      (world) => (region(world, 45).fertility = fx(0.999)),
      (world) => (region(world, 45).farmed = true),
      (world) => world.starts.reverse(),
      (world) => world.independents.pop(),
      (world) => world.settlements.push(createSettlement(0, 0, 45)),
      (world) => world.movers.push(createScout(0, 0, 45)),
      (world) => world.civilisations[0]?.mapsFrom.push(1),
    ];
    const prints = changes.map((change) => {
      const world = newWorld();
      change(world);
      return hashWorld(world);
    });
    expect(new Set([hashWorld(newWorld()), ...prints]).size).toBe(changes.length + 1);
  });

  it('land stays as it is while time passes', () => {
    const world = newWorld();
    for (let i = 0; i < 100; i++) step(world, data);
    expect(world.regions).toEqual(newWorld().regions);
  });
});

describe('claims', () => {
  it('stay in order of civilisation, one for each', () => {
    const land = region(newWorld(), 45);
    setClaim(land, 2, fx(5));
    setClaim(land, 0, fx(1));
    setClaim(land, 2, fx(3.5));
    expect(land.claims).toEqual([
      { civ: 0, strength: 1000 },
      { civ: 2, strength: 3500 },
    ]);
    expect(claimStrength(land, 2)).toBe(3500);
    expect(claimStrength(land, 1)).toBe(0);
  });

  it('go away at zero', () => {
    const land = region(newWorld(), 45);
    setClaim(land, 1, fx(2));
    setClaim(land, 1, fx(0));
    expect(land.claims).toEqual([]);
  });
});

it('the main terrain is the largest part', () => {
  for (const land of newWorld().regions) {
    const largest = Math.max(...land.mix.map(({ share }) => share));
    expect(land.mix.find(({ share }) => share === largest)?.terrain).toBe(mainTerrain(land));
  }
});
