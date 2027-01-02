import type { Cell, GridSize } from '@alive/hex';
import { cellToId, distance } from '@alive/hex';
import { landOf } from './place-floors.ts';
import type { MapHome, RoadLink } from './sample-map.ts';

/**
 * The streets inside places that cover several regions, as in mockup 0.2: each region is joined to
 * the nearest older one it touches. They are drawn, laid and bridged like roads. Where a real road
 * joins the two there is none. Their ids are below 0, so they never meet those of roads.
 */
export function streetsOf(size: GridSize, home: Pick<MapHome, 'cell' | 'more'>): RoadLink[] {
  const own = landOf(home);
  return own.slice(1).flatMap((to, i) => {
    const from = own.slice(0, i + 1).find((older) => distance(older, to) === 1);
    return from ? [linkOf(size, from, to)] : [];
  });
}

function linkOf(size: GridSize, a: Cell, b: Cell): RoadLink {
  const [idA, idB] = [cellToId(size, a), cellToId(size, b)];
  // The region that was taken has one street to an older one, so its number is enough.
  return { id: -1 - idB, ...(idA < idB ? { from: a, to: b } : { from: b, to: a }) };
}

/** The roads of a world and the streets of its places, sorted by id. */
export function withStreets(
  size: GridSize,
  roads: readonly RoadLink[],
  homes: readonly MapHome[],
): RoadLink[] {
  const keyOf = ({ from, to }: RoadLink): string => `${cellToId(size, from)} ${cellToId(size, to)}`;
  const joined = new Set(roads.map(keyOf));
  const streets = homes
    .flatMap((home) => streetsOf(size, home))
    .filter((street) => !joined.has(keyOf(street)));
  return streets.length > 0 ? [...streets.sort((a, b) => a.id - b.id), ...roads] : [...roads];
}
