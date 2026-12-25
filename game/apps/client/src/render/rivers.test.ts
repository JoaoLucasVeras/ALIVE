import { cellCorners, cellToId, idToCell, move, oppositeEdge } from '@alive/hex';
import { describe, expect, it } from 'vitest';
import { centre, HEX_UNITS } from './map-units.ts';
import type { RiverLine } from './rivers.ts';
import { riverLines } from './rivers.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';
import { campMap } from './sample-map.ts';
import { wholeLand } from './whole-land.ts';

const size = { cols: 8, rows: 6 };

/** Land everywhere but the first column, with a river along the given edges, on both banks. */
function landWith(edges: [col: number, row: number, edge: number][]): SampleMap {
  const regions = Array.from({ length: size.cols * size.rows }, (_, id): SampleRegion => {
    const cell = idToCell(size, id);
    return {
      cell,
      terrain: cell.col === 0 ? 'water' : 'plains',
      owner: undefined,
      fog: 'clear',
      rivers: [],
    };
  });
  for (const [col, row, edge] of edges) {
    regions[cellToId(size, { col, row })]?.rivers?.push(edge);
    const across = move({ col, row }, edge);
    regions[cellToId(size, across)]?.rivers?.push(oppositeEdge(edge));
  }
  return { ...campMap(), size, regions, river: [] };
}
/** The line between the rows 2 and 3, from the sea to the east. */
const SHORE_TO_EAST: [number, number, number][] = [
  [1, 2, 1],
  [2, 2, 2],
  [2, 2, 1],
  [3, 2, 2],
  [3, 2, 1],
  [4, 2, 2],
  [4, 2, 1],
];
/** One that comes down from the north and meets it. */
const FROM_NORTH: [number, number, number] = [3, 2, 0];

const ends = ({ points }: RiverLine) => [points[0], points.at(-1)] as const;

describe('rivers', () => {
  it('follow the edges of the regions, a little loosely', () => {
    const [river, ...others] = riverLines(landWith(SHORE_TO_EAST));
    expect(others).toEqual([]);
    const corners = [1, 2, 3, 4].flatMap((col) => cellCorners({ col, row: 2 }));
    // The last point lies out in the water.
    for (const { x, y } of river?.points.slice(0, -1) ?? []) {
      const near = corners.map((c) => Math.hypot(c.x / HEX_UNITS - x, c.y / HEX_UNITS - y));
      expect(Math.min(...near)).toBeLessThan(10);
    }
    expect(river?.points).toHaveLength(SHORE_TO_EAST.length + 2);
  });

  it('run on into the water where they end', () => {
    const [river] = riverLines(landWith(SHORE_TO_EAST));
    const mouth = river?.points.at(-1);
    const sea = centre({ col: 0, row: 2 });
    const other = centre({ col: 0, row: 3 });
    const away = [sea, other].map((c) => Math.hypot(c.x - (mouth?.x ?? 0), c.y - (mouth?.y ?? 0)));
    expect(Math.min(...away)).toBeLessThan(40);
  });

  it('join the line of a longer river, and are narrower than it', () => {
    const lines = riverLines(landWith([...SHORE_TO_EAST, FROM_NORTH]));
    expect(lines).toHaveLength(2);
    const [main, side] = lines as [RiverLine, RiverLine];
    expect(side.width).toBeLessThan(main.width);
    const [, meets] = ends(side);
    const away = main.points.map(({ x, y }) =>
      Math.hypot(x - (meets?.x ?? 0), y - (meets?.y ?? 0)),
    );
    // On the bend itself: near the corner it bends towards, but not on it.
    expect(Math.min(...away)).toBeLessThan(15);
  });

  it('are the same however the regions list them, and when only one bank is known', () => {
    const both = landWith([...SHORE_TO_EAST, FROM_NORTH]);
    const oneBank = {
      ...both,
      regions: both.regions.map((r): SampleRegion => (r.cell.row === 2 ? r : { ...r, rivers: [] })),
    };
    expect(riverLines(oneBank)).toEqual(riverLines(both));
  });

  it('draw a river whose end is not known yet', () => {
    const map = landWith([
      [4, 2, 2],
      [4, 2, 1],
    ]);
    expect(riverLines(map)).toHaveLength(1);
  });

  it('stop at a ring of edges, which only a hand-made map can have', () => {
    const ring = [0, 1, 2, 3, 4, 5].map((edge): [number, number, number] => [4, 3, edge]);
    expect(riverLines(landWith(ring)).length).toBeGreaterThan(0);
  });

  it('leave the river of the mockup as it is', () => {
    const [river, ...others] = riverLines(campMap());
    expect(others).toEqual([]);
    expect(river?.width).toBe(12);
    expect(river?.points).toHaveLength(campMap().river.length);
  });

  it('draw every river edge of a real world once', () => {
    const map = wholeLand(7, { size: 'small' });
    const edges = map.regions.reduce((sum, { rivers = [] }) => sum + rivers.length, 0) / 2;
    const lines = riverLines(map);
    // Every line has one more point than edges: its end in the water, or where it meets another.
    const drawn = lines.reduce((sum, { points }) => sum + points.length - 2, 0);
    const joining = edges - drawn;
    expect(edges).toBeGreaterThan(50);
    // The first edge of a joining river runs from the bend itself, and not from a corner.
    expect(joining).toBeGreaterThanOrEqual(0);
    expect(joining).toBeLessThan(lines.length);
    for (const { width } of lines) {
      expect(width).toBeGreaterThan(6);
      expect(width).toBeLessThanOrEqual(12);
    }
  });
});
