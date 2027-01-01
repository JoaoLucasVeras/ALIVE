import type { Cell, GridSize } from '@alive/hex';
import { cellToId } from '@alive/hex';
import type { RoadLink, SampleMap } from './sample-map.ts';

/** Roads that follow each other, from one place or fork to the next. It is drawn as one line. */
export interface Chain {
  /** The regions it goes through. One more than there are links. */
  cells: readonly Cell[];
  links: readonly RoadLink[];
}

/** Joins the roads of a map up. Each one begins at the older of the places it joins. */
export function chainsOf({ size, homes, roadLinks = [] }: SampleMap): Chain[] {
  const places = new Map(homes.map(({ cell }, i) => [cellToId(size, cell), i]));
  const at = new Map<number, RoadLink[]>();
  for (const link of roadLinks) {
    for (const cell of [link.from, link.to]) {
      const id = cellToId(size, cell);
      const links = at.get(id);
      if (links) links.push(link);
      else at.set(id, [link]);
    }
  }
  const isEnd = (id: number): boolean => places.has(id) || at.get(id)?.length !== 2;
  const byAge = (a: number, b: number): number =>
    (places.get(a) ?? Infinity) - (places.get(b) ?? Infinity) || a - b;
  const all = [...at.keys()].sort((a, b) => a - b);
  // A road that runs in a circle has no end, so it begins anywhere.
  const starts = [...all.filter(isEnd).sort(byAge), ...all];
  const used = new Set<RoadLink>();
  return starts.flatMap((start) =>
    (at.get(start) ?? []).flatMap((first): Chain[] => {
      if (used.has(first)) return [];
      const links: RoadLink[] = [];
      const cells: Cell[] = [];
      let here = start;
      for (let next: RoadLink | undefined = first; next;) {
        used.add(next);
        links.push(next);
        const [near, far] = ends(size, next, here);
        cells.push(near);
        here = cellToId(size, far);
        next = isEnd(here) ? undefined : at.get(here)?.find((link) => !used.has(link));
        if (!next) cells.push(far);
      }
      return [{ cells, links }];
    }),
  );
}

const ends = (size: GridSize, { from, to }: RoadLink, near: number): [Cell, Cell] =>
  cellToId(size, from) === near ? [from, to] : [to, from];
