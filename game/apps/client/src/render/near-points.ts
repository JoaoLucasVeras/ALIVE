import type { Point } from '@alive/hex';

/** Finds the points close to a place without looking at all of them. */
export function nearPoints<P extends Point>(
  points: readonly P[],
  reach: number,
): (at: Point) => readonly P[] {
  const squares = new Map<string, P[]>();
  const square = (value: number): number => Math.floor(value / reach);
  for (const point of points) {
    const [col, row] = [square(point.x), square(point.y)];
    for (let i = col - 1; i <= col + 1; i++) {
      for (let k = row - 1; k <= row + 1; k++) {
        const list = squares.get(`${i},${k}`);
        if (list) list.push(point);
        else squares.set(`${i},${k}`, [point]);
      }
    }
  }
  return ({ x, y }) => squares.get(`${square(x)},${square(y)}`) ?? [];
}
