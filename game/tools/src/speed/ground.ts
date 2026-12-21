import type { Cell, GridSize } from '@alive/hex';
import { cellToId, idToCell, isInside, neighbours } from '@alive/hex';
import { rng } from '@alive/sim';
import type { Terrain } from './catalogue.ts';

/** A test map with an exact number of land regions. Not the game's map generator. */
export interface Ground {
  size: GridSize;
  land: number;
  terrain: Terrain[];
  cells: Cell[];
  /** The neighbours of each region that are on the map. */
  near: number[][];
}

/** Land's share of the map, as in mockup 0.2. */
const LAND_PERCENT = 48;

export function makeGround(land: number, seed: number): Ground {
  const total = Math.ceil((land * 100) / LAND_PERCENT);
  const cols = Math.ceil(Math.sqrt((total * 100) / 68));
  const size = { cols, rows: Math.ceil(total / cols) };
  const ids = Array.from({ length: size.cols * size.rows }, (_, id) => id);
  const cells = ids.map((id) => idToCell(size, id));

  const height = noise(size, seed, 'height', 12);
  const wet = noise(size, seed, 'wet', 9);
  // Keeps the sea along the edges of the map.
  const inland = cells.map(({ col, row }) =>
    Math.min(400, 90 * Math.min(col, row, size.cols - 1 - col, size.rows - 1 - row)),
  );
  const level = ids.map((id) => (height[id] ?? 0) + (inland[id] ?? 0));
  const byHeight = [...ids].sort((a, b) => (level[b] ?? 0) - (level[a] ?? 0) || a - b);

  const terrain: Terrain[] = ids.map(() => 'water');
  byHeight.slice(0, land).forEach((id, rank) => {
    const row = cells[id]?.row ?? 0;
    const damp = wet[id] ?? 0;
    terrain[id] =
      rank * 100 < land * 7
        ? 'mountain'
        : rank * 100 < land * 18
          ? 'hills'
          : row * 100 < size.rows * 16
            ? 'tundra'
            : row * 100 > size.rows * 72 && damp < 480
              ? 'desert'
              : damp > 560
                ? 'forest'
                : damp > 535
                  ? 'wetland'
                  : 'plains';
  });
  const near = cells.map((cell) =>
    neighbours(cell)
      .filter((next) => isInside(size, next))
      .map((next) => cellToId(size, next)),
  );
  return { size, land, terrain, cells, near };
}

/** Smooth random heights from 0 to about 1000, in whole numbers. */
function noise({ cols, rows }: GridSize, seed: number, name: string, wide: number): number[] {
  const result = new Array<number>(cols * rows).fill(0);
  const layers: [step: number, percent: number][] = [
    [wide, 60],
    [Math.ceil(wide / 2), 28],
    [Math.ceil(wide / 4), 12],
  ];
  layers.forEach(([step, share], layer) => {
    const stream = rng.createStream(seed, `${name} ${layer}`);
    const across = Math.ceil(cols / step) + 2;
    const points = Array.from({ length: across * (Math.ceil(rows / step) + 2) }, () =>
      rng.int(stream, 1001),
    );
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = col % step;
        const y = row % step;
        const corner = ((row - y) / step) * across + (col - x) / step;
        const top = (points[corner] ?? 0) * (step - x) + (points[corner + 1] ?? 0) * x;
        const low =
          (points[corner + across] ?? 0) * (step - x) + (points[corner + across + 1] ?? 0) * x;
        const value = Math.trunc((top * (step - y) + low * y) / (step * step));
        result[row * cols + col] =
          (result[row * cols + col] ?? 0) + Math.trunc((value * share) / 100);
      }
    }
  });
  return result;
}
