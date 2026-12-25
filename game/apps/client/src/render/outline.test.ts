import { cellToId } from '@alive/hex';
import { describe, expect, it } from 'vitest';
import { dashes, linesAround } from './outline.ts';

const size = { cols: 8, rows: 8 };
const id = (col: number, row: number): number => cellToId(size, { col, row });
const long = (points: { x: number; y: number }[]): number =>
  points.reduce((sum, { x, y }, i) => {
    const before = points[i - 1];
    return before ? sum + Math.hypot(x - before.x, y - before.y) : 0;
  }, 0);

describe('the line around what is picked', () => {
  it('goes around one region, and once around several that touch', () => {
    expect(linesAround(size, [])).toEqual([]);
    const [one, ...more] = linesAround(size, [id(3, 3)]);
    expect(more).toEqual([]);
    expect(one?.closed).toBe(true);
    expect(one?.points).toHaveLength(6);
    const pair = linesAround(size, [id(3, 3), id(4, 3)]);
    expect(pair).toHaveLength(1);
    expect(pair[0]?.points).toHaveLength(10);
  });

  it('is whole at the edge of the map, and in two parts for land that does not touch', () => {
    expect(linesAround(size, [id(0, 0)])[0]?.points).toHaveLength(6);
    expect(linesAround(size, [id(0, 0), id(5, 5)])).toHaveLength(2);
  });

  it('is cut into even dashes that go around the corners', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 25, y: 0 },
      { x: 25, y: 25 },
      { x: 0, y: 25 },
    ];
    const parts = dashes({ points, closed: true }, 6, 4);
    expect(parts).toHaveLength(10);
    for (const part of parts) expect(long(part)).toBeCloseTo(6);
    expect(parts[2]).toEqual([
      { x: 20, y: 0 },
      { x: 25, y: 0 },
      { x: 25, y: 1 },
    ]);
    expect(dashes({ points: [], closed: true }, 6, 4)).toEqual([]);
  });
});
