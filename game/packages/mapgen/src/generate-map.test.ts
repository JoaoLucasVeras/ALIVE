import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { fx } from '@alive/data/fx';
import { createStream, int } from '@alive/data/rng';
import { distance, idToCell } from '@alive/hex';
import { describe, expect, it } from 'vitest';
import { across, makeGrid, NONE, stepsFrom } from './grid.ts';
import { generateMap } from './generate-map.ts';
import { Heap } from './heap.ts';
import { makeHeights } from './heights.ts';
import { noise } from './noise.ts';
import { fitsPlace } from './resources.ts';
import { makeRivers } from './rivers.ts';
import type { MapSettings } from './settings.ts';
import { gridSize, shapeLand } from './shape-land.ts';
import { nearestPlace, spreadOver, stepsBetween } from './spread.ts';

const small: MapSettings = { size: 'small', shape: 'continent' };
const { resources } = loadGameData(gameData);

describe('generateMap', () => {
  it('refuses settings that do not exist', () => {
    const luck = createStream(1, 'map');
    const make = (settings: Partial<MapSettings>) => () =>
      generateMap({ ...small, ...settings }, luck, resources);
    expect(make({ size: 'tiny' as 'small' })).toThrow('"tiny"');
    expect(make({ shape: 'flat' as 'islands' })).toThrow('"flat"');
    for (const civilisations of [0, 1.5, 4]) {
      expect(make({ civilisations })).toThrow(`1 to 3 peoples, not ${civilisations}`);
    }
  });

  it('depends on the luck it is given, and on nothing else', () => {
    const luck = createStream(5, 'map');
    const first = generateMap(small, luck, resources);
    expect(generateMap(small, createStream(5, 'map'), resources)).toEqual(first);
    // The stream has moved on, so a second map from it is another one.
    expect(generateMap(small, luck, resources)).not.toEqual(first);
  });

  it('has as many starts as peoples', () => {
    for (const civilisations of [1, 2, 3]) {
      const map = generateMap({ ...small, civilisations }, createStream(2, 'map'), resources);
      expect(map.starts).toHaveLength(civilisations);
      expect(map.unfair).toBe(false);
    }
  });

  it('puts one more resource on the map without moving the others', () => {
    const jade = {
      id: 'jade',
      places: [
        {
          ...{ percent: fx(10), ground: ['hills' as const], patches: false, temperatures: null },
          ...{ beside: null, apart: 0, overseas: false },
        },
      ],
    };
    const before = generateMap(small, createStream(3, 'map'), resources);
    const after = generateMap(small, createStream(3, 'map'), [...resources, jade]);
    const lists = after.regions.map((land) => land.resources.filter((id) => id !== 'jade'));
    expect(lists).toEqual(before.regions.map((land) => land.resources));
    expect(after.regions.some((land) => land.resources.includes('jade'))).toBe(true);
    expect(after.starts).toEqual(before.starts);
  });

  it('gives the most even starts it can, and says so, when no map is fair', () => {
    const withoutTin = resources.filter(({ id }) => id !== 'tin_ore');
    const map = generateMap(small, createStream(1, 'map'), withoutTin);
    expect(map.unfair).toBe(true);
    expect(new Set(map.starts).size).toBe(3);
  });
});

describe('resources', () => {
  const luck = createStream(4, 'map');
  const { size, regions } = generateMap({ ...small, civilisations: 1 }, luck, resources);
  const grid = makeGrid(size);

  it('lie in exactly the part of the regions that the design says', () => {
    const [place] = resources.find(({ id }) => id === 'copper_ore')?.places ?? [];
    if (!place) throw new Error('Copper ore has no place');
    const fits = regions.filter((land) => fitsPlace(grid, regions, land, place));
    const found = regions.filter((land) => land.resources.includes('copper_ore'));
    expect(found.every((land) => fits.includes(land))).toBe(true);
    // Home and overseas are rounded on their own.
    expect(Math.abs(found.length - fits.length * 0.2)).toBeLessThanOrEqual(1);
  });

  it('that people make lie nowhere, and crops from overseas lie only there', () => {
    const luckToo = createStream(4, 'map');
    const map = generateMap({ ...small, civilisations: 1 }, luckToo, resources);
    const far = new Set(map.overseas);
    const where = (id: string) => map.regions.filter((land) => land.resources.includes(id));
    for (const id of ['grain', 'meat', 'milk', 'wool', 'hides']) expect(where(id)).toEqual([]);
    for (const id of ['cotton', 'coffee', 'sugar', 'potatoes_and_maize']) {
      expect(where(id).length).toBeGreaterThan(0);
      expect(where(id).every((land) => far.has(land.id))).toBe(true);
    }
  });
});

describe('spreading', () => {
  const grid = makeGrid({ cols: 30, rows: 20 });
  const all = Array.from({ length: grid.count }, (_, id) => id);

  it('counts steps as the hex package does', () => {
    const luck = createStream(1, 'steps');
    for (let i = 0; i < 500; i++) {
      const [a, b] = [int(luck, grid.count), int(luck, grid.count)];
      const steps = distance(idToCell(grid.size, a), idToCell(grid.size, b));
      expect(stepsBetween(grid, a, b)).toBe(steps);
      expect(nearestPlace(grid, [a], [b, a])[0]).toBe(a === b ? 0 : 1);
    }
  });

  it('gives everybody about the same land', () => {
    const places = spreadOver(grid, all, all, 6, createStream(1, 'spread')) ?? [];
    const shares = places.map(() => 0);
    for (const owner of nearestPlace(grid, all, places)) shares[owner] = (shares[owner] ?? 0) + 1;
    expect(new Set(places).size).toBe(6);
    expect(Math.min(...shares)).toBeGreaterThan(60);
  });

  it('gives nothing when there are too few places', () => {
    expect(spreadOver(grid, all, [1, 2], 3, createStream(1, 'spread'))).toBeUndefined();
  });
});

describe('rivers', () => {
  const luck = createStream(3, 'map');
  const grid = makeGrid(gridSize(small));
  const shape = shapeLand(grid, small, luck);
  if (!shape) throw new Error('The land did not fit');
  const heights = makeHeights(grid, shape, luck);
  const rivers = makeRivers(grid, shape, heights, luck);

  it('run between two regions of land, each edge once', () => {
    const edges = rivers.flatMap(({ course }) => course);
    for (const [region, edge] of edges) {
      expect(shape.lands[region]).not.toBe(NONE);
      expect(shape.lands[across(grid, region, edge)]).toBe(shape.lands[region]);
    }
    const names = edges.map(([region, edge]) => {
      const other = across(grid, region, edge);
      return `${Math.min(region, other)} ${Math.max(region, other)}`;
    });
    expect(new Set(names).size).toBe(names.length);
  });

  it('start higher than they end', () => {
    const height = ([region, edge]: readonly [number, number]): number =>
      (heights.height[region] ?? 0) + (heights.height[across(grid, region, edge)] ?? 0);
    const down = rivers.filter(({ course }) => {
      const [first, last] = [course[0], course.at(-1)];
      return first && last && course.length > 1 && height(first) > height(last);
    });
    // A few cross a ridge on the way out of a valley that has no lower way to the sea.
    expect(down.length / rivers.length).toBeGreaterThan(0.9);
  });
});

describe('the parts', () => {
  it('a heap gives the smallest key first, and equal keys by id', () => {
    const luck = createStream(1, 'heap');
    const heap = new Heap();
    const rows = Array.from({ length: 200 }, (_, id) => ({ key: (luck[1] + id * 7919) % 23, id }));
    for (const { key, id } of rows) heap.push(key, id);
    const out: number[] = [];
    for (let id = heap.pop(); id !== undefined; id = heap.pop()) out.push(id);
    expect(out).toEqual(rows.sort((a, b) => a.key - b.key || a.id - b.id).map(({ id }) => id));
    expect(heap.size).toBe(0);
  });

  it('noise is whole, from 0 to 1000, and changes little from one region to the next', () => {
    const grid = makeGrid({ cols: 60, rows: 40 });
    const values = noise(grid, createStream(1, 'noise'), 12);
    let jump = 0;
    values.forEach((value, id) => {
      const other = across(grid, id, 0);
      if (other !== NONE) jump = Math.max(jump, Math.abs(value - (values[other] ?? 0)));
    });
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThanOrEqual(1000);
    expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(400);
    expect(jump).toBeLessThan(200);
  });

  it('steps go around what they cannot go through', () => {
    const grid = makeGrid({ cols: 5, rows: 1 });
    const steps = stepsFrom(
      grid,
      (id) => id === 0,
      9,
      (id) => id !== 2,
    );
    expect([...steps]).toEqual([0, 1, 9, 9, 9]);
  });

  it('steps count outward and stop at the limit', () => {
    const grid = makeGrid({ cols: 9, rows: 1 });
    expect([...stepsFrom(grid, (id) => id === 0, 4)]).toEqual([0, 1, 2, 3, 4, 4, 4, 4, 4]);
  });
});
