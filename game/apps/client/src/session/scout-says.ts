import type { Terrain } from '@alive/mapgen';
import type { Mover, Settlement } from '@alive/sim';
import { days, nameOf } from './advisor-words.ts';
import { directionTo, GROUND } from './land-words.ts';
import type { Saying } from './steward-says.ts';
import type { WorldState } from './worker-session.ts';

/** More new kinds of things than this are not named. */
const MOST_NAMED = 3;

type Known = Pick<WorldState, 'size' | 'regions'>;

/** That a scout has left home. True for as long as they are out. */
export function leftText({ size }: Known, { region, to, cause }: Mover): string {
  const way = directionTo(size, region, to);
  return cause === 'priority'
    ? `Exploration is High, so another scout has gone to the ${way}.`
    : `A scout has gone to the ${way}, to see what lies beyond the land we know.`;
}

/** What a scout who is home again has seen on a way that took so many days. */
export function backText(world: Known, home: Settlement, { found }: Mover, took: number): string {
  const back = `Our scout is back after ${days(took)}`;
  if (found.length === 0) return `${back} and saw nothing new.`;
  const many = `${found.length} new ${found.length === 1 ? 'region' : 'regions'}`;
  const finds = firstOfTheirKind(world, home, found);
  return `${back} and saw ${many}${finds ? `. ${finds}` : `${mostly(world, found)}.`}`;
}

/** The ground that is more than half of it. */
function mostly({ regions }: Known, found: readonly number[]): string {
  const many = new Map<Terrain, number>();
  for (const id of found) {
    const terrain = regions[id]?.land.mix[0]?.terrain;
    if (terrain) many.set(terrain, (many.get(terrain) ?? 0) + 1);
  }
  const most = [...many].find(([, count]) => count * 2 > found.length);
  return most && found.length > 1 ? `, mostly ${GROUND[most[0]]}` : '';
}

/** What lies there and nowhere else on the land they know, the rarest first. */
function firstOfTheirKind(
  { size, regions }: Known,
  home: Settlement,
  found: readonly number[],
): string {
  const isNew = new Set(found);
  const before = new Set(
    regions.flatMap((region) =>
      region && !isNew.has(region.land.id) ? region.land.resources : [],
    ),
  );
  const where = new Map<string, number[]>();
  for (const id of found) {
    for (const resource of regions[id]?.land.resources ?? []) {
      if (!before.has(resource)) where.set(resource, [...(where.get(resource) ?? []), id]);
    }
  }
  const all = [...where].sort(([, a], [, b]) => a.length - b.length);
  const [only] = all;
  if (!only) return '';
  if (all.length === 1 && only[1].length === 1) {
    const way = directionTo(size, home.regions[0] ?? 0, only[1][0] ?? 0);
    return `They found ${nameOf(only[0])} in the ${way}, the first we know of.`;
  }
  const names = all.slice(0, MOST_NAMED).map(([resource]) => resource);
  return `They found the first ${andOf(names.map(nameOf))} we know of.`;
}

/** "clay", "clay and reeds", "clay, reeds and fish". */
const andOf = (words: readonly string[]): string =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

/** Why nobody explores, although it is time. */
export function scoutSayings({ civilisation: { focus, scouting } }: WorldState): Saying[] {
  if (!scouting.nothingNew || focus.exploration === 'low') return [];
  return [
    {
      ...{ advisor: 'Pathfinder', topic: 'scouts', key: 'nothing new', level: 'note', rank: 2 },
      text: 'We know all the land that a scout can get to and be back from in time, so nobody sets off.',
    },
  ];
}
