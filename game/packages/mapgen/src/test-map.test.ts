import { cellToId, idToCell, isInside, move } from '@alive/hex';
import { describe, expect, it } from 'vitest';
import { isWater, mainTerrain, SITES, TEMPERATURES, TERRAINS } from './land.ts';
import { testMap } from './test-map.ts';

const { size, regions } = testMap();

describe('the test map', () => {
  it('is 14 by 10, and has some of everything', () => {
    expect(regions).toHaveLength(140);
    expect(new Set(regions.map(mainTerrain))).toEqual(new Set(TERRAINS));
    expect(new Set(regions.map((land) => land.temperature))).toEqual(new Set(TEMPERATURES));
    expect(new Set(regions.map((land) => land.rainfall)).size).toBe(3);
    expect(regions.flatMap((land) => land.site ?? []).sort()).toEqual([...SITES]);
    expect(new Set(regions.map((land) => land.mix.length))).toEqual(new Set([1, 2, 3]));
  });

  it('has three starts, two independent peoples and something in every kind of green land', () => {
    const { starts, independents } = testMap();
    expect([starts.length, independents.length]).toEqual([3, 2]);
    const green = regions.filter((land) => !isWater(land) && mainTerrain(land) !== 'tundra');
    expect(green.every((land) => land.resources.length > 0)).toBe(true);
  });

  it('has the sea all around it', () => {
    const edge = regions.filter(({ col, row }) => !isInsideAll(col, row));
    expect(edge.every((land) => mainTerrain(land) === 'sea')).toBe(true);
  });

  it('has two rivers, and each reaches water', () => {
    const ends = riverEnds();
    expect(ends).toHaveLength(4);
    const wet = ends.filter((corner) => corner.some((id) => regions[id] && isWater(regions[id])));
    expect(wet).toHaveLength(2);
  });
});

function isInsideAll(col: number, row: number): boolean {
  return [0, 1, 2, 3, 4, 5].every((edge) => isInside(size, move({ col, row }, edge)));
}

/** The corners where a river starts or ends, each as the three regions that meet there. */
function riverEnds(): number[][] {
  const seen = new Map<string, { corner: number[]; edges: number }>();
  for (const land of regions) {
    // Edges 0 to 2, so that each river edge is counted from one bank only.
    for (const edge of land.rivers.filter((e) => e < 3)) {
      const cell = idToCell(size, land.id);
      const id = (turn: number): number => cellToId(size, move(cell, (edge + turn) % 6));
      for (const corner of [
        [land.id, id(0), id(1)],
        [land.id, id(0), id(5)],
      ]) {
        const key = corner.sort((a, b) => a - b).join();
        const known = seen.get(key) ?? { corner, edges: 0 };
        known.edges += 1;
        seen.set(key, known);
      }
    }
  }
  return [...seen.values()].filter(({ edges }) => edges === 1).map(({ corner }) => corner);
}
