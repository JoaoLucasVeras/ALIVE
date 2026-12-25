import type { Cell } from '@alive/hex';
import { cellToId, isInside, neighbours } from '@alive/hex';
import type { SampleMap, SampleRegion } from './sample-map.ts';

/** The regions across each edge, where they are on the map. */
export function regionsAround(
  { size, regions }: SampleMap,
  cell: Cell,
): (SampleRegion | undefined)[] {
  return neighbours(cell).map((next) =>
    isInside(size, next) ? regions[cellToId(size, next)] : undefined,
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
