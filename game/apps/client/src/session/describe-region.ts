import type { Claim, RegionView } from '@alive/sim';
import { toNumber } from '@alive/sim';
import type { Rainfall, Site, Temperature, Terrain } from '@alive/mapgen';
import { DESIGN } from './design-data.ts';
import type { PlayerView } from './player-view.ts';
import type { Holder, RegionState } from './session-view.ts';

const GROUND: Readonly<Record<Terrain, string>> = {
  plains: 'Plains',
  forest: 'Forest',
  hills: 'Hills',
  mountain: 'Mountains',
  desert: 'Desert',
  wetland: 'Wetland',
  tundra: 'Tundra',
  lake: 'Lake',
  sea: 'Sea',
};
const TEMPERATURE: Readonly<Record<Temperature, string>> = {
  cold: 'Cold',
  mild: 'Mild',
  warm: 'Warm',
  tropical: 'Tropical',
};
const RAIN: Readonly<Record<Rainfall, string>> = {
  dry: 'dry',
  medium: 'some rain',
  wet: 'wet',
};
const SITE: Readonly<Record<Site, string>> = {
  fertileDelta: 'Fertile delta',
  mountainPass: 'Mountain pass',
  sacredGrove: 'Sacred grove',
};
const { full: FULL } = DESIGN.defaults.claims;
const RESOURCES = new Map(DESIGN.resources.map(({ id, name }) => [id, name]));
const nameOf = (resource: string): string => RESOURCES.get(resource) ?? resource;

/**
 * One region as the player's people knows it. It reads only what the screen was told, so ore that
 * this people cannot find is not in it, nor who holds land that it only remembers. Undefined when
 * the map has no such region.
 */
export function describeRegion(
  view: Pick<PlayerView, 'regions' | 'people'>,
  id: number,
  civ: string,
): RegionState | undefined {
  const region = view.regions[id];
  if (region === undefined) return undefined;
  if (region === null) return { id, known: 'never', ground: [], beside: [], resources: [] };
  const { land, now } = region;
  const holder = (who: number): Holder =>
    who === view.people
      ? { civ: who, name: civ, you: true }
      : // Peoples do not meet and learn each other's names yet.
        { civ: who, name: 'Another people', you: false };
  const deposits = new Map(now?.deposits.map((deposit) => [deposit.resource, deposit]));
  const ground = percentages(land.mix.map(({ share }) => share));
  const claims = now?.claims.filter((claim) => !isSettled(claim, now)) ?? [];
  return {
    id,
    known: now ? 'now' : 'before',
    ground: land.mix.map(({ terrain }, i) => ({ name: GROUND[terrain], percent: ground[i] ?? 0 })),
    climate: `${TEMPERATURE[land.temperature]}, ${RAIN[land.rainfall]}`,
    beside: [...(land.rivers.length > 0 ? ['River'] : []), ...(land.coast ? ['Coast'] : [])],
    ...(land.site && { site: SITE[land.site] }),
    resources: land.resources
      .map((resource) => {
        const deposit = deposits.get(resource);
        return {
          name: nameOf(resource),
          ...(deposit && {
            left: Math.floor(toNumber(deposit.left)),
            size: Math.floor(toNumber(deposit.size)),
          }),
        };
      })
      // What runs out comes first, as it has more to say.
      .sort((a, b) => Number('left' in b) - Number('left' in a) || (a.name < b.name ? -1 : 1)),
    ...(now && {
      owner: now.owner === null ? null : holder(now.owner),
      claims: claims.map((claim) => ({
        by: holder(claim.civ),
        percent: Math.round((claim.strength * 100) / FULL),
      })),
    }),
  };
}

/** The claim of whoever holds the land, when nobody else has one. There is nothing more to say of it. */
const isSettled = ({ civ }: Claim, { owner, claims }: NonNullable<RegionView['now']>): boolean =>
  civ === owner && claims.length === 1;

/** Whole percentages that add up to 100. What rounding leaves over goes to the largest. */
export function percentages(parts: readonly number[]): number[] {
  const total = parts.reduce((sum, part) => sum + part, 0);
  const percents = parts.map((part) => Math.round((part * 100) / total));
  const most = parts.indexOf(Math.max(...parts));
  const over = 100 - percents.reduce((sum, percent) => sum + percent, 0);
  return percents.map((percent, i) => (i === most ? percent + over : percent));
}
