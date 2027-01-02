import type { Cell } from '@alive/hex';
import { cellToId, isInside, neighbours } from '@alive/hex';
import { sameData } from '../session/same-data.ts';
import type { Course } from './road-course.ts';
import { coursesOf } from './road-course.ts';
import type { MapHome, SampleMap, SampleRegion } from './sample-map.ts';

/** The regions across each edge, where they are on the map. */
export function regionsAround(
  { size, regions }: SampleMap,
  cell: Cell,
): (SampleRegion | undefined)[] {
  return neighbours(cell).map((next) =>
    isInside(size, next) ? regions[cellToId(size, next)] : undefined,
  );
}

/** Whether two regions have the same land. Who holds it and the fog are drawn elsewhere. */
export function looksSame(a: SampleRegion, b: SampleRegion | undefined): boolean {
  if (a === b) return true;
  return (
    a.terrain === b?.terrain &&
    a.climate === b?.climate &&
    sameData(a.patches, b?.patches) &&
    sameData(a.rivers, b?.rivers)
  );
}

/**
 * The regions of the new map that look different, and those next to them, as coasts and patches of
 * ground depend on what is across the border.
 */
export function regionsToRedraw(
  before: SampleMap,
  map: SampleMap,
  looksSame: (a: SampleRegion, b: SampleRegion | undefined) => boolean,
): ReadonlySet<SampleRegion> {
  const redraw = new Set<SampleRegion>();
  map.regions.forEach((region, id) => {
    if (looksSame(region, before.regions[id])) return;
    redraw.add(region);
    for (const other of regionsAround(map, region.cell)) if (other) redraw.add(other);
  });
  return redraw;
}

/** The regions that a road came to, left or runs through another way, and those around them. */
export function regionsWithOtherRoads(before: SampleMap, map: SampleMap): SampleRegion[] {
  const [old, now] = [coursesOf(before), coursesOf(map)];
  if (old === now) return [];
  const isIn = (all: readonly Course[], { points }: Course): boolean =>
    all.some((course) => course.points === points);
  return [...old.filter((road) => !isIn(now, road)), ...now.filter((road) => !isIn(old, road))]
    .flatMap(({ cells }) => cells)
    .flatMap((cell) => [map.regions[cellToId(map.size, cell)], ...regionsAround(map, cell)])
    .filter((region) => region !== undefined);
}

/** The regions where a home came, went, built or became the first one, and those around them. */
export function regionsWithOtherHomes(before: SampleMap, map: SampleMap): SampleRegion[] {
  if (before.homes === map.homes) return [];
  const placeOf = ({ cell, first, buildings, more = [] }: MapHome): string => {
    const land = more.flatMap((region) => [cellToId(map.size, region.cell), region.after]);
    return [cellToId(map.size, cell), first, ...land, ...buildings].join();
  };
  const [old, now] = [new Set(before.homes.map(placeOf)), new Set(map.homes.map(placeOf))];
  const other = [
    ...before.homes.filter((home) => !now.has(placeOf(home))),
    ...map.homes.filter((home) => !old.has(placeOf(home))),
  ];
  return other
    .flatMap(({ cell, more = [] }) => [cell, ...more.map((region) => region.cell)])
    .flatMap((cell) => [map.regions[cellToId(map.size, cell)], ...regionsAround(map, cell)])
    .filter((region) => region !== undefined);
}
