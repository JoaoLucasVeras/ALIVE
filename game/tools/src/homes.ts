import type { ResourcePlace, Waterside } from '@alive/data';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { cellToId, distance, neighboursInside } from '@alive/hex';
import type { GameMap, Land, MapSettings } from '@alive/mapgen';
import {
  INDEPENDENT_FROM_START,
  INDEPENDENTS_APART,
  isWater,
  LAND_PER_INDEPENDENT,
  LAND_REGIONS,
  mainTerrain,
  PEOPLES,
  SITE_FROM_START,
  SITES_APART,
  START_LAND_PERCENT,
  START_NEAR,
  START_ROOM,
  STARTS_APART,
} from '@alive/mapgen';

export const { resources: RESOURCES } = loadGameData(gameData);

/** What one people finds around its start. Distances are steps on foot, over land. */
export interface StartFacts {
  region: number;
  wood: number;
  stone: number;
  clay: number;
  grain: number;
  /** Berries or game. */
  food: number;
  tin: number;
  /** Regions of land it can walk to in a few steps. */
  room: number;
  /** Regions of land that are nearer to it than to any other start. */
  land: number;
  /** Steps in a straight line to the nearest other start. */
  neighbour: number;
}

/** Measures every start from the outside, without asking the generator how it was chosen. */
export function startFacts(map: GameMap): StartFacts[] {
  const far = new Set(map.overseas);
  const starts = map.starts.map((id) => map.regions[id] as Land);
  const land = starts.map(() => 0);
  for (const region of map.regions) {
    if (isWater(region) || far.has(region.id)) continue;
    const steps = starts.map((start) => distance(start, region));
    const nearest = steps.indexOf(Math.min(...steps));
    land[nearest] = (land[nearest] ?? 0) + 1;
  }
  return starts.map((start, i) => {
    const walks = walkFrom(map, start.id);
    const to = (...ids: string[]): number =>
      walks.findIndex((ring) =>
        ring.some((id) => ids.some((name) => map.regions[id]?.resources.includes(name))),
      );
    return {
      region: start.id,
      ...{ wood: to('wood'), stone: to('stone'), clay: to('clay'), grain: to('wild_grain') },
      ...{ food: to('berries', 'game'), tin: to('tin_ore') },
      room: walks.slice(0, START_ROOM.steps + 1).flat().length,
      land: land[i] ?? 0,
      neighbour: Math.min(
        ...starts.filter((other) => other !== start).map((other) => distance(start, other)),
      ),
    };
  });
}

/** The regions that can be reached on foot, by the number of steps it takes. */
function walkFrom(map: GameMap, start: number): number[][] {
  const seen = new Set([start]);
  const rings = [[start]];
  for (const ring of rings) {
    const next: number[] = [];
    for (const id of ring) {
      for (const cell of neighboursInside(map.size, map.regions[id] as Land)) {
        const other = cellToId(map.size, cell);
        if (seen.has(other) || isWater(map.regions[other] as Land)) continue;
        seen.add(other);
        next.push(other);
      }
    }
    if (next.length > 0) rings.push(next);
  }
  return rings;
}

/** Everything about the starts, sites and independent peoples that is not as the plan asks. */
export function homeProblems(map: GameMap, settings: MapSettings): string[] {
  const { size, civilisations, landPerIndependent = LAND_PER_INDEPENDENT } = settings;
  const problems: string[] = [];
  const expect = (good: boolean, problem: string): void => void (good || problems.push(problem));
  const starts = startFacts(map);
  const wanted = civilisations ?? PEOPLES[size];
  expect(!map.unfair, 'no fair starts were found');
  expect(starts.length === wanted, `${starts.length} starts, not ${wanted}`);
  const home = map.regions.filter((land) => !isWater(land)).length - map.overseas.length;
  for (const { region, tin, room, land, neighbour, ...near } of starts) {
    for (const [what, steps] of Object.entries(near)) {
      const close = steps >= 0 && steps <= START_NEAR;
      expect(close, `start ${region} has no ${what} within ${START_NEAR} steps`);
    }
    expect(tin >= 0, `start ${region} cannot walk to tin`);
    expect(room >= START_ROOM.regions, `start ${region} has room for ${room} regions`);
    expect(neighbour >= STARTS_APART, `start ${region} is ${neighbour} from another`);
    const percent = (land * starts.length * 100) / home;
    expect(percent >= START_LAND_PERCENT.least, `start ${region} has ${percent}% of a share`);
    expect(map.regions[region]?.temperature !== 'cold', `start ${region} is cold`);
  }
  const tin = starts.map((start) => start.tin);
  expect(Math.max(...tin) - Math.min(...tin) <= 1, `tin is ${tin.join(', ')} steps away`);

  const cells = (ids: readonly number[]): Land[] => ids.map((id) => map.regions[id] as Land);
  const gap = (a: Land[], b: Land[]): number =>
    Math.min(
      ...a.flatMap((one) => b.filter((two) => two !== one).map((two) => distance(one, two))),
    );
  const begin = cells(map.starts);
  const independents = cells(map.independents);
  const share = Math.round(LAND_REGIONS[size] / landPerIndependent);
  expect(independents.length === share, `${independents.length} independent peoples`);
  expect(gap(independents, independents) >= INDEPENDENTS_APART, 'independent peoples are close');
  expect(gap(independents, begin) >= INDEPENDENT_FROM_START, 'an independent people at a start');
  const sites = map.regions.filter(({ site }) => site !== null);
  expect(sites.length > 0, 'no special sites');
  expect(gap(sites, sites) >= SITES_APART, 'special sites are close');
  expect(gap(sites, begin) >= SITE_FROM_START, 'a special site at a start');
  return problems;
}

/** Every resource that lies where the design does not put it, or is missing where it could lie. */
export function resourceProblems(map: GameMap): string[] {
  const problems: string[] = [];
  const far = new Set(map.overseas);
  const waters = map.regions.map((land) => watersBeside(map, land));
  for (const { id, places } of RESOURCES) {
    const fits = map.regions.filter((land) =>
      places.some(
        (place) =>
          (far.has(land.id) || !place.overseas) && matches(land, waters[land.id] ?? [], place),
      ),
    );
    const allowed = new Set(fits.map((land) => land.id));
    const found = map.regions.filter((land) => land.resources.includes(id));
    const wrong = found.filter((land) => !allowed.has(land.id));
    if (wrong.length > 0) problems.push(`${id} is in region ${wrong[0]?.id ?? ''}, a wrong place`);
    const missing = (at: Land[], here: Land[]): boolean => at.length > 0 && here.length === 0;
    const atHome = (land: Land): boolean => !far.has(land.id);
    if (missing(fits.filter(atHome), found.filter(atHome))) problems.push(`no ${id}`);
    // Rare ones keep their distance.
    const apart = Math.max(0, ...places.map((place) => place.apart));
    const close = found.some((a, i) =>
      found.slice(0, i).some((b) => apart > 1 && distance(a, b) < apart),
    );
    if (close) problems.push(`${id} lies too close together`);
  }
  return problems;
}

function watersBeside(map: GameMap, land: Land): Waterside[] {
  const around = neighboursInside(map.size, land).map((cell) =>
    mainTerrain(map.regions[cellToId(map.size, cell)] as Land),
  );
  const waters: Waterside[] = land.rivers.length > 0 ? ['river'] : [];
  if (around.includes('sea')) waters.push('coast');
  if (around.includes('lake')) waters.push('lake');
  return waters;
}

function matches(land: Land, waters: readonly Waterside[], place: ResourcePlace): boolean {
  const { ground, patches, temperatures, beside } = place;
  const kinds = patches ? land.mix : land.mix.slice(0, 1);
  return (
    (ground ? kinds.some(({ terrain }) => ground.includes(terrain)) : !isWater(land)) &&
    (temperatures?.includes(land.temperature) ?? true) &&
    (beside?.some((water) => waters.includes(water)) ?? true)
  );
}
