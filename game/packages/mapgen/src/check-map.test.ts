import { fx } from '@alive/data/fx';
import { describe, expect, it } from 'vitest';
import { checkMap, MapError } from './check-map.ts';
import type { GameMap, Land } from './land.ts';
import { testMap } from './test-map.ts';

/** Changes one region of a good map, and returns what the check says about it. */
function problemsWith(id: number, change: (land: Land) => void): readonly string[] {
  const map = testMap();
  const land = map.regions[id];
  if (!land) throw new RangeError(`No region ${id}`);
  change(land);
  return problemsOf(map);
}

function problemsOf(map: GameMap): readonly string[] {
  try {
    checkMap(map);
    return [];
  } catch (error) {
    if (error instanceof MapError) return error.problems;
    throw error;
  }
}

// Region 45 is inland, 29 is on the coast, 0 is sea and 62 is the lake.
describe('checkMap', () => {
  it('accepts the test map', () => {
    expect(problemsOf(testMap())).toEqual([]);
  });

  it.each<[string, number, (land: Land) => void, string]>([
    ['a wrong id', 45, (land) => (land.id = 7), 'region 45 has the id 7'],
    ['a wrong place', 45, (land) => (land.col = 9), 'region 45 is at 9,3'],
    ['no terrain', 45, (land) => (land.mix = []), 'region 45 has no terrain'],
    [
      'terrain that is not whole',
      45,
      (land) => (land.mix = [{ terrain: 'plains', share: fx(0.9) }]),
      'region 45 has terrain that adds up to 900, not 1000',
    ],
    [
      'the largest terrain last',
      45,
      (land) => (land.mix = [part('plains', 0.3), part('forest', 0.7)]),
      'region 45 does not list its largest first',
    ],
    [
      'one terrain twice',
      45,
      (land) => (land.mix = [part('plains', 0.5), part('plains', 0.5)]),
      'region 45 lists plains twice',
    ],
    [
      'sea inside land',
      45,
      (land) => (land.mix = [part('plains', 0.5), part('sea', 0.5)]),
      'region 45 mixes sea with land',
    ],
    [
      'an unknown terrain',
      45,
      (land) => (land.mix = [part('lava' as 'plains', 1)]),
      'region 45 has the unknown terrain "lava"',
    ],
    [
      'an unknown temperature',
      45,
      (land) => (land.temperature = 'hot' as 'warm'),
      'region 45 is "hot"',
    ],
    ['unknown rain', 45, (land) => (land.rainfall = 'snow' as 'wet'), 'region 45 has "snow" rain'],
    ['a site in the sea', 0, (land) => (land.site = 'sacredGrove'), 'region 0 has a special site'],
    ['an unknown site', 45, (land) => (land.site = 'x' as 'sacredGrove'), 'region 45 has a "x"'],
    ['a river on one bank only', 45, (land) => (land.rivers = [0]), 'that region 46 does not have'],
    ['a river on edge 6', 45, (land) => (land.rivers = [6]), 'region 45 has a river on edge 6'],
    ['rivers out of order', 45, (land) => (land.rivers = [2, 1]), 'does not list its rivers in'],
    ['a river in the lake', 62, (land) => (land.rivers = [0]), 'has a river in water, on edge 0'],
    ['a river off the map', 0, (land) => (land.rivers = [4]), 'along the end of the map'],
    [
      'a resource twice',
      45,
      (land) => (land.resources = ['wood', 'wood']),
      'does not list its resources in order, once each',
    ],
    ['a coast inland', 46, (land) => (land.coast = true), 'region 46 is not on the sea'],
    ['a missing coast', 29, (land) => (land.coast = false), 'region 29 touches the sea'],
  ])('refuses %s', (_name, id, change, message) => {
    expect(problemsWith(id, change).join('\n')).toContain(message);
  });

  it('refuses a map with a region missing, or without a size', () => {
    const map = testMap();
    const short = { ...map, regions: map.regions.slice(1) };
    expect(problemsOf(short)[0]).toContain('has 139 regions');
    const flat = { ...map, size: { cols: 0, rows: 5 }, regions: [] };
    expect(problemsOf(flat)[0]).toContain('not possible');
  });

  it.each<[string, (map: GameMap) => void, string]>([
    ['sea overseas', (map) => map.overseas.push(0), 'region 0 is overseas, and is not land'],
    ['a region that is not there', (map) => map.overseas.push(900), 'region 900 is overseas'],
    ['overseas out of order', (map) => map.overseas.push(46, 45), 'are not in order'],
    ['overseas beside home', (map) => map.overseas.push(45), 'touches region 46, which is not'],
    ['a cold land overseas', (map) => map.overseas.push(...coldIsland(map)), 'no warm region'],
    ['a start at sea', (map) => map.starts.push(0), 'region 0 is a start, and is not land'],
    ['a start twice', (map) => map.starts.push(44), 'region 44 is a start, and is taken already'],
    [
      'a start overseas',
      (map) => (map.overseas = map.starts = coldIsland(map)),
      'region 12 is a start, and is overseas',
    ],
    [
      'an independent people at a start',
      (map) => (map.independents = [44]),
      'region 44 is a home of an independent people, and is taken already',
    ],
    ['independents out of order', (map) => map.independents.reverse(), 'peoples are not in order'],
  ])('refuses %s', (_name, change, message) => {
    const map = testMap();
    change(map);
    expect(problemsOf(map).join('\n')).toContain(message);
  });

  it('accepts a warm land overseas', () => {
    const map = testMap();
    map.overseas = coldIsland(map);
    for (const id of map.overseas) (map.regions[id] as Land).temperature = 'warm';
    expect(problemsOf(map)).toEqual([]);
  });

  it('lists every problem at once', () => {
    const map = testMap();
    for (const id of [45, 46]) {
      const land = map.regions[id];
      if (land) land.mix = [];
    }
    expect(problemsOf(map)).toHaveLength(2);
  });
});

function part(terrain: Land['mix'][number]['terrain'], share: number): Land['mix'][number] {
  return { terrain, share: fx(share) };
}

/** Makes one region of land in the open sea, in the north-east corner. */
function coldIsland({ regions }: GameMap): number[] {
  const land = regions[12] as Land;
  land.mix = [part('plains', 1)];
  land.coast = true;
  return [12];
}
