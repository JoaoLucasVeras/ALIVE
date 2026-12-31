import type { Cell } from '@alive/hex';
import { cellToId, idToCell, spiral } from '@alive/hex';
import { describe, expect, it } from 'vitest';
import { borderEdges, borderLines, insideEdge } from './borders.ts';
import { centre, corners } from './map-units.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';

const size = { cols: 12, rows: 12 };
const middle = { col: 5, row: 5 };

/** A map of plains where `land` belongs to people 0. */
function held(land: readonly Cell[], other: Partial<SampleRegion> = {}): SampleMap {
  const ids = new Set(land.map((cell) => cellToId(size, cell)));
  return {
    size,
    start: { x: 0, y: 0, zoom: 1 },
    regions: Array.from({ length: size.cols * size.rows }, (_, id) => ({
      cell: idToCell(size, id),
      terrain: 'plains' as const,
      owner: undefined,
      fog: 'clear' as const,
      ...(ids.has(id) ? { owner: 0 } : other),
    })),
    homes: [],
    settlements: [],
    river: [],
    roads: [],
    places: [],
  };
}
const edgesOf = (map: SampleMap, civ = 0) =>
  borderEdges(
    map,
    map.regions.filter(({ owner }) => owner === civ),
    civ,
  );

describe('the border of a people', () => {
  it('goes once around a single region', () => {
    const [line, ...more] = borderLines(edgesOf(held([middle])), 0);
    expect(more).toEqual([]);
    expect(line?.closed).toBe(true);
    expect(line?.points).toEqual(corners(middle));
  });

  it('runs only where land ends, not between regions of one people', () => {
    // Around seven regions there are 18 edges.
    const edges = edgesOf(held(spiral(middle, 1)));
    expect(edges).toHaveLength(18);
    expect(borderLines(edges, 2)).toHaveLength(1);
  });

  it('goes around land in the middle that is not theirs, and around land that lies apart', () => {
    const ringed = spiral(middle, 1).slice(1);
    expect(borderLines(edgesOf(held([...ringed, { col: 10, row: 10 }])), 2)).toHaveLength(3);
  });

  it('is there between two peoples, once for each', () => {
    const map = held([middle], { owner: 1 });
    expect(edgesOf(map, 0)).toHaveLength(6);
    expect(borderLines(edgesOf(map, 1), 2).every(({ closed }) => closed)).toBe(true);
  });

  it('closes at the end of the map', () => {
    expect(borderLines(edgesOf(held([{ col: 0, row: 0 }])), 2)).toMatchObject([{ closed: true }]);
  });

  it('is left out next to land that nobody sees today', () => {
    const map = held([middle]);
    const east = map.regions[cellToId(size, { col: 6, row: 5 })] as SampleRegion;
    east.fog = 'dimmed';
    const [line, ...more] = borderLines(edgesOf(map), 0);
    expect(more).toEqual([]);
    expect(line?.closed).toBe(false);
    // Five edges have six ends, and the line begins where the open side ends.
    expect(line?.points).toEqual([1, 2, 3, 4, 5, 0].map((i) => corners(middle)[i]));
  });

  it('lies inside the land, and so do its marks', () => {
    const { x, y } = centre(middle);
    const edges = edgesOf(held([middle]));
    const [line] = borderLines(edges, 2);
    for (const point of line?.points ?? []) {
      expect(Math.hypot(point.x - x, point.y - y)).toBeCloseTo(54, 0);
    }
    for (const edge of edges) {
      const { at, way } = insideEdge(edge, 13);
      expect(Math.hypot(at.x - x, at.y - y)).toBeCloseTo(48.5 - 13, 0);
      expect(Math.hypot(way.x, way.y)).toBeCloseTo(1);
    }
  });
});
