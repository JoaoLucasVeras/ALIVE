import { CELLS, steps } from '../../011-larger-world/source/land.ts';
import { PLACES } from '../../011-larger-world/source/peoples.ts';
import type { Map as Land } from './model.ts';

/** Where Ashvale's places stand in mockup 0.2, in the order they are founded. */
export const OURS = PLACES.filter((p) => p.civ === 0).sort((a, b) => a.rank - b.rank);
export const MAP: Land = {
  sites: OURS.map((p, id) => ({ id, away: steps(p.cell, OURS[0]!.cell), space: p.grow.length })),
  apart: (a, b) => steps(OURS[a]!.cell, OURS[b]!.cell),
};
export const cellsOf = (site: number, regions: number): number[] => OURS[site]!.grow.slice(0, regions);
export const LAND = CELLS.filter((h) => h.t !== 'water');
