import { createStream } from '@alive/data/rng';
import { describe, expect, it } from 'vitest';
import { across, makeGrid, NONE, stepsFrom } from './grid.ts';
import { generateMap } from './generate-map.ts';
import { Heap } from './heap.ts';
import { makeHeights } from './heights.ts';
import { noise } from './noise.ts';
import { makeRivers } from './rivers.ts';
import type { MapSettings } from './settings.ts';
import { gridSize, shapeLand } from './shape-land.ts';

const small: MapSettings = { size: 'small', shape: 'continent' };

describe('generateMap', () => {
  it('refuses settings that do not exist', () => {
    const luck = createStream(1, 'map');
    expect(() => generateMap({ ...small, size: 'tiny' as 'small' }, luck)).toThrow('"tiny"');
    expect(() => generateMap({ ...small, shape: 'flat' as 'islands' }, luck)).toThrow('"flat"');
  });

  it('depends on the luck it is given, and on nothing else', () => {
    const luck = createStream(5, 'map');
    const first = generateMap(small, luck);
    expect(generateMap(small, createStream(5, 'map'))).toEqual(first);
    // The stream has moved on, so a second map from it is another one.
    expect(generateMap(small, luck)).not.toEqual(first);
  });

  it('leaves special sites to the next step', () => {
    const { regions } = generateMap(small, createStream(1, 'map'));
    expect(regions.every(({ site }) => site === null)).toBe(true);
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

  it('steps count outward and stop at the limit', () => {
    const grid = makeGrid({ cols: 9, rows: 1 });
    expect([...stepsFrom(grid, (id) => id === 0, 4)]).toEqual([0, 1, 2, 3, 4, 4, 4, 4, 4]);
  });
});
