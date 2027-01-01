import { expect, it } from 'vitest';
import type { Cell } from '@alive/hex';
import { cellToId, neighbours } from '@alive/hex';
import { chainsOf } from './road-chains.ts';
import type { MapHome, RoadLink, SampleMap } from './sample-map.ts';
import { campMap } from './sample-map.ts';

const map = campMap();
const at = (col: number, row: number): Cell => ({ col, row });
const home = (id: number, cell: Cell): MapHome =>
  ({ ...map.homes[0], id, cell, first: id === 0 }) as MapHome;
function link(a: Cell, b: Cell): RoadLink {
  const [from, to] = cellToId(map.size, a) < cellToId(map.size, b) ? [a, b] : [b, a];
  return { id: cellToId(map.size, from) * 1000 + cellToId(map.size, to), from, to };
}
const along = (...cells: Cell[]): RoadLink[] =>
  cells.slice(1).map((to, i) => link(cells[i] as Cell, to));
const chains = (homes: Cell[], links: RoadLink[]): string[] => {
  const given: SampleMap = {
    ...map,
    homes: homes.map((cell, i) => home(i, cell)),
    roadLinks: links.sort((a, b) => a.id - b.id),
  };
  return chainsOf(given).map(({ cells }) => cells.map(({ col, row }) => `${col},${row}`).join(' '));
};

it('joins roads into one line that begins at the older place', () => {
  const way = along(at(5, 6), at(6, 6), at(7, 6), at(8, 6));
  expect(chains([at(5, 6), at(8, 6)], way)).toEqual(['5,6 6,6 7,6 8,6']);
  expect(chains([at(8, 6), at(5, 6)], way)).toEqual(['8,6 7,6 6,6 5,6']);
});

it('cuts a line at every place and fork on its way', () => {
  const way = along(at(5, 6), at(6, 6), at(7, 6), at(8, 6));
  expect(chains([at(5, 6), at(6, 6), at(8, 6)], [...way])).toEqual(['5,6 6,6', '6,6 7,6 8,6']);
  const [fork = at(0, 0)] = neighbours(at(7, 6)).filter(({ row }) => row === 7);
  expect(chains([at(5, 6)], [...way, link(at(7, 6), fork)])).toHaveLength(3);
});

it('leaves out no road, not even one that runs in a circle', () => {
  const ring = neighbours(at(8, 6));
  const links = along(...ring, ring[0] as Cell);
  const [only, ...others] = chainsOf({ ...map, homes: [], roadLinks: links });
  expect(others).toEqual([]);
  expect(only?.links).toHaveLength(6);
  expect(only?.cells).toHaveLength(7);
  expect(chains([], [])).toEqual([]);
});
