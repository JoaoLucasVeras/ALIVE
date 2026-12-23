import { describe, expect, it } from 'vitest';
import type { Cell } from './index.ts';
import * as hex from './index.ts';

const size = { cols: 9, rows: 8 };
const cells: Cell[] = Array.from({ length: 72 }, (_, id) => hex.idToCell(size, id));
/** Also above and left of the map, where numbers are negative. */
const around: Cell[] = [];
for (let row = -4; row <= 4; row++) for (let col = -4; col <= 4; col++) around.push({ col, row });

describe('coordinates', () => {
  it('convert there and back', () => {
    for (const cell of around) {
      expect(hex.axialToCell(hex.cellToAxial(cell))).toEqual(cell);
      const cube = hex.cellToCube(cell);
      expect(cube.q + cube.r + cube.s).toBe(0);
      expect(hex.cubeToCell(cube)).toEqual(cell);
      expect(hex.axialToCube(hex.cubeToAxial(cube))).toEqual(cube);
    }
    expect(hex.cellToAxial({ col: 2, row: 3 })).toEqual({ q: 1, r: 3 });
    expect(hex.sameCell({ col: 1, row: 2 }, { col: 1, row: 2 })).toBe(true);
    expect(hex.sameCell({ col: 1, row: 2 }, { col: 2, row: 1 })).toBe(false);
  });
});

describe('the edge of the map', () => {
  it('does not wrap', () => {
    expect(hex.isInside(size, { col: 0, row: 0 })).toBe(true);
    for (const [col, row] of [
      [-1, 0],
      [0, -1],
      [9, 0],
      [0, 8],
    ] as const) {
      expect(hex.isInside(size, { col, row })).toBe(false);
      expect(() => hex.cellToId(size, { col, row })).toThrow('Outside the map');
    }
    expect(hex.neighboursInside(size, { col: 0, row: 0 })).toHaveLength(2);
    expect(hex.neighboursInside(size, { col: 0, row: 1 })).toHaveLength(5);
    expect(hex.neighboursInside(size, { col: 4, row: 4 })).toHaveLength(6);
  });

  it('gives every cell its own id', () => {
    expect(cells.map((cell) => hex.cellToId(size, cell))).toEqual(cells.map((_, id) => id));
    for (const id of [-1, 72, 1.5]) expect(() => hex.idToCell(size, id)).toThrow('No region');
  });
});

describe('neighbours', () => {
  it('go clockwise from the east, on even and odd rows', () => {
    const names = (cell: Cell) => hex.neighbours(cell).map(({ col, row }) => `${col},${row}`);
    expect(names({ col: 4, row: 4 })).toEqual(['5,4', '4,5', '3,5', '3,4', '3,3', '4,3']);
    expect(names({ col: 4, row: 3 })).toEqual(['5,3', '5,4', '4,4', '3,3', '4,2', '5,2']);
  });

  it('share one edge, seen from both sides', () => {
    for (const cell of around) {
      hex.neighbours(cell).forEach((next, edge) => {
        expect(hex.edgeBetween(cell, next)).toBe(edge);
        expect(hex.move(next, hex.oppositeEdge(edge))).toEqual(cell);
        const [start, end] = hex.cellEdge(cell, edge);
        expect(hex.cellEdge(next, hex.oppositeEdge(edge))).toEqual([end, start]);
      });
    }
    expect(hex.edgeBetween({ col: 0, row: 0 }, { col: 3, row: 0 })).toBeUndefined();
    expect(() => hex.direction(6)).toThrow('0 to 5');
    expect(() => hex.oppositeEdge(-1)).toThrow('0 to 5');
    expect(() => hex.cellEdge({ col: 0, row: 0 }, 6)).toThrow('0 to 5');
  });
});

describe('distance, rings and spirals', () => {
  it('distance matches the number of steps found by walking', () => {
    const start = { col: 4, row: 3 };
    const steps = new Map([[hex.cellToId(size, start), 0]]);
    const queue = [start];
    for (const cell of queue) {
      for (const next of hex.neighboursInside(size, cell)) {
        const id = hex.cellToId(size, next);
        if (steps.has(id)) continue;
        steps.set(id, (steps.get(hex.cellToId(size, cell)) ?? 0) + 1);
        queue.push(next);
      }
    }
    for (const cell of cells) {
      expect(hex.distance(start, cell)).toBe(steps.get(hex.cellToId(size, cell)));
    }
  });

  it('a ring holds every cell at that distance, once, and each touches the next', () => {
    for (const centre of [
      { col: 4, row: 4 },
      { col: 4, row: 3 },
    ]) {
      expect(hex.ring(centre, 0)).toEqual([centre]);
      for (const radius of [1, 2, 5]) {
        const ring = hex.ring(centre, radius);
        expect(new Set(ring.map((cell) => `${cell.col},${cell.row}`)).size).toBe(6 * radius);
        ring.forEach((cell, i) => {
          expect(hex.distance(centre, cell)).toBe(radius);
          expect(hex.distance(cell, ring[(i + 1) % ring.length] as Cell)).toBe(1);
        });
      }
    }
    expect(hex.spiral({ col: 4, row: 4 }, 3)).toHaveLength(1 + 6 + 12 + 18);
    expect(hex.spiral({ col: 4, row: 4 }, 3)[0]).toEqual({ col: 4, row: 4 });
    expect(() => hex.ring({ col: 0, row: 0 }, -1)).toThrow('Bad radius');
  });
});

describe('neighbours by id', () => {
  it('are the same as by cell, in the same order, on maps of any shape', () => {
    for (const [cols, rows] of [
      [1, 1],
      [1, 5],
      [6, 1],
      [2, 2],
      [7, 6],
      [8, 9],
    ] as const) {
      const size = { cols, rows };
      for (let id = 0; id < cols * rows; id++) {
        const cells = hex.neighboursInside(size, hex.idToCell(size, id));
        expect(hex.neighbourIds(size, id)).toEqual(cells.map((cell) => hex.cellToId(size, cell)));
      }
    }
  });
});

describe('lines', () => {
  it('connect every pair of cells in the fewest steps, with no gaps', () => {
    for (const a of cells) {
      for (const b of cells) {
        const line = hex.line(a, b);
        const steps = hex.distance(a, b);
        const gaps = line.filter(
          (cell, i) => i > 0 && hex.distance(line[i - 1] as Cell, cell) !== 1,
        );
        if (line.length !== steps + 1 || gaps.length > 0)
          expect.fail(JSON.stringify({ a, b, line }));
        if (!hex.sameCell(line[0] as Cell, a) || !hex.sameCell(line[steps] as Cell, b)) {
          expect.fail(JSON.stringify({ a, b, line }));
        }
      }
    }
  });
});

describe('places on the plane', () => {
  it('finds the cell for its centre and for points well inside it', () => {
    for (const cell of around) {
      const centre = hex.cellCentre(cell);
      expect(hex.cellAt(centre)).toEqual(cell);
      for (const corner of hex.cellCorners(cell)) {
        const inside = {
          x: centre.x + Math.trunc((corner.x - centre.x) * 0.97),
          y: centre.y + Math.trunc((corner.y - centre.y) * 0.97),
        };
        expect(hex.cellAt(inside)).toEqual(cell);
      }
    }
  });

  it('agrees with checking every cell, for points all over the map', () => {
    const wide: Cell[] = [];
    for (let row = -7; row <= 7; row++) for (let col = -7; col <= 7; col++) wide.push({ col, row });
    for (let x = -500; x <= 500; x += 13) {
      for (let y = -500; y <= 500; y += 11) {
        const away = (cell: Cell) => {
          const centre = hex.cellCentre(cell);
          return (centre.x - x) ** 2 + (centre.y - y) ** 2;
        };
        const nearest = Math.min(...wide.map(away));
        if (away(hex.cellAt({ x, y })) !== nearest) expect.fail(`${x},${y}`);
      }
    }
  });

  it('uses whole numbers only', () => {
    for (const cell of around) {
      for (const point of [hex.cellCentre(cell), ...hex.cellCorners(cell)]) {
        expect(Number.isInteger(point.x) && Number.isInteger(point.y)).toBe(true);
      }
    }
  });
});
