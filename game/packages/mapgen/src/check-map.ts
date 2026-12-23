import { SCALE } from '@alive/data/fx';
import {
  cellToId,
  DIRECTIONS,
  idToCell,
  isInside,
  move,
  neighboursInside,
  oppositeEdge,
  sameCell,
} from '@alive/hex';
import type { GameMap, Land } from './land.ts';
import { isWater, mainTerrain, RAINFALLS, SITES, TEMPERATURES, TERRAINS } from './land.ts';

/** Lists everything wrong with a map, each with its place. */
export class MapError extends Error {
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super(`The map has ${problems.length} problem(s):\n- ${problems.join('\n- ')}`);
    this.name = 'MapError';
    this.problems = problems;
  }
}

/** Throws a `MapError` unless every region is complete and agrees with the regions around it. */
export function checkMap(map: GameMap): void {
  const { size, regions, overseas } = map;
  if (![size.cols, size.rows].every((side) => Number.isSafeInteger(side) && side > 0)) {
    throw new MapError([`the size ${size.cols} by ${size.rows} is not possible`]);
  }
  const expected = size.cols * size.rows;
  if (regions.length !== expected) {
    throw new MapError([`it has ${regions.length} regions, and its size needs ${expected}`]);
  }
  const problems: string[] = [];
  // Neighbours can only be compared once each region makes sense on its own.
  regions.forEach((land, id) => {
    for (const problem of alone(map, land, id)) problems.push(`region ${id} ${problem}`);
  });
  if (problems.length === 0) {
    for (const land of regions) {
      for (const problem of withNeighbours(map, land))
        problems.push(`region ${land.id} ${problem}`);
    }
  }
  overseas.forEach((id, i) => {
    const land = regions[id];
    if (!land || isWater(land)) problems.push(`region ${id} is overseas, and is not land`);
    if (id <= (overseas[i - 1] ?? -1)) problems.push('the regions overseas are not in order');
  });
  problems.push(...homes(map));
  if (problems.length === 0) problems.push(...acrossTheOcean(map));
  if (problems.length > 0) throw new MapError(problems);
}

function alone({ size }: GameMap, land: Land, id: number): string[] {
  const problems: string[] = [];
  if (land.id !== id) problems.push(`has the id ${land.id}`);
  if (!sameCell(land, idToCell(size, id))) problems.push(`is at ${land.col},${land.row}`);
  if (!TEMPERATURES.includes(land.temperature)) problems.push(`is "${land.temperature}"`);
  if (!RAINFALLS.includes(land.rainfall)) problems.push(`has "${land.rainfall}" rain`);
  if (land.site !== null && !SITES.includes(land.site)) problems.push(`has a "${land.site}"`);

  if (land.resources.some((id, i) => i > 0 && id <= (land.resources[i - 1] ?? ''))) {
    problems.push('does not list its resources in order, once each');
  }

  if (land.mix.length === 0) return [...problems, 'has no terrain'];
  land.mix.forEach(({ terrain, share }, i) => {
    if (!TERRAINS.includes(terrain)) problems.push(`has the unknown terrain "${terrain}"`);
    if (land.mix.findIndex((other) => other.terrain === terrain) < i) {
      problems.push(`lists ${terrain} twice`);
    }
    if (!Number.isSafeInteger(share) || share <= 0) problems.push(`has ${share} of ${terrain}`);
    if (share > (land.mix[i - 1]?.share ?? share)) problems.push('does not list its largest first');
  });
  const total = land.mix.reduce((sum, { share }) => sum + share, 0);
  if (total !== SCALE) problems.push(`has terrain that adds up to ${total}, not ${SCALE}`);
  if (land.mix.length > 1 && land.mix.some(({ terrain }) => terrain === 'sea')) {
    problems.push('mixes sea with land');
  }
  if (isWater(land) && land.site !== null) problems.push('has a special site in the water');

  land.rivers.forEach((edge, i) => {
    if (!DIRECTIONS[edge]) problems.push(`has a river on edge ${edge}`);
    if (edge <= (land.rivers[i - 1] ?? -1)) problems.push('does not list its rivers in order');
  });
  return problems;
}

function withNeighbours({ size, regions }: GameMap, land: Land): string[] {
  const problems: string[] = [];
  const across = (edge: number): Land | undefined => {
    const cell = move(land, edge);
    return isInside(size, cell) ? regions[cellToId(size, cell)] : undefined;
  };
  for (const edge of land.rivers) {
    const other = across(edge);
    if (!other) problems.push(`has a river along the end of the map, on edge ${edge}`);
    else if (isWater(land) || isWater(other))
      problems.push(`has a river in water, on edge ${edge}`);
    else if (!other.rivers.includes(oppositeEdge(edge))) {
      problems.push(`has a river on edge ${edge} that region ${other.id} does not have`);
    }
  }
  const touchesSea = DIRECTIONS.some((_, edge) => {
    const other = across(edge);
    return other !== undefined && mainTerrain(other) === 'sea';
  });
  const coast = !isWater(land) && touchesSea;
  if (land.coast !== coast) problems.push(coast ? 'touches the sea' : 'is not on the sea');
  return problems;
}

/** Peoples begin and live on land, each on a region of its own, and never across the ocean. */
function homes({ regions, overseas, starts, independents }: GameMap): string[] {
  const problems: string[] = [];
  const far = new Set(overseas);
  const taken = new Set<number>();
  for (const [ids, what] of [
    [starts, 'a start'],
    [independents, 'a home of an independent people'],
  ] as const) {
    for (const id of ids) {
      const land = regions[id];
      if (!land || land.mix.length === 0 || isWater(land)) {
        problems.push(`region ${id} is ${what}, and is not land`);
      }
      if (far.has(id)) problems.push(`region ${id} is ${what}, and is overseas`);
      if (taken.has(id)) problems.push(`region ${id} is ${what}, and is taken already`);
      taken.add(id);
    }
  }
  if (independents.some((id, i) => id <= (independents[i - 1] ?? -1))) {
    problems.push('the independent peoples are not in order');
  }
  return problems;
}

/** The land across the ocean touches no other land, and has somewhere warm for its crops. */
function acrossTheOcean({ size, regions, overseas }: GameMap): string[] {
  if (overseas.length === 0) return [];
  const problems: string[] = [];
  const far = new Set(overseas);
  for (const id of overseas) {
    for (const cell of neighboursInside(size, idToCell(size, id))) {
      const other = regions[cellToId(size, cell)];
      if (other && !isWater(other) && !far.has(other.id)) {
        problems.push(`region ${id} is overseas, and touches region ${other.id}, which is not`);
      }
    }
  }
  const warm = overseas.some((id) => ['warm', 'tropical'].includes(regions[id]?.temperature ?? ''));
  if (!warm) problems.push('the land overseas has no warm region');
  return problems;
}
