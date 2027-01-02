import type { GameData, Resource } from '@alive/data';
import { depositsIn } from './deposit.ts';
import { farm } from './farmland.ts';
import type { Fx } from './fx.ts';
import { fx } from './fx.ts';
import type { Knowledge } from './knowledge.ts';
import type { Region } from './region.ts';
import type { Settlement } from './settlement.ts';
import type { World } from './world.ts';

/** The land that one farm works today. */
export interface Field {
  region: number;
  /** How much of a full harvest the soil gives. */
  fertility: Fx;
  /** How many people can work there. */
  workers: number;
}

/** Whether there can be fields in a region: it has the right ground, or ground that can be cleared. */
function canFarm(
  { mix }: Region,
  ground: readonly string[],
  { clears }: Pick<Knowledge, 'clears'>,
): 'now' | 'cleared' | undefined {
  if (mix.some(({ terrain }) => ground.includes(terrain))) return 'now';
  return mix.some(({ terrain }) => clears.has(terrain)) ? 'cleared' : undefined;
}

/** The regions near a place that can have fields, the most fertile first. Nobody clears land needlessly. */
export function farmlandOf(
  { regions }: Pick<World, 'regions'>,
  land: readonly number[],
  { raisedIn }: Pick<Resource, 'raisedIn'>,
  knowledge: Pick<Knowledge, 'clears'>,
): Region[] {
  if (!raisedIn) return [];
  const near = land.flatMap((id) => regions[id] ?? []);
  const which = (how: 'now' | 'cleared'): Region[] =>
    near.filter((region) => canFarm(region, raisedIn.ground, knowledge) === how);
  const open = which('now');
  return (open.length > 0 ? open : which('cleared')).sort(
    (a, b) => b.fertility - a.fertility || a.id - b.id,
  );
}

/**
 * Where the farms of a place are worked today. Each takes another region as long as there is one, the most
 * fertile first, so that tired soil can rest.
 */
export function fieldsOf(
  world: Pick<World, 'regions'>,
  { buildings }: Pick<Settlement, 'buildings'>,
  land: readonly number[],
  resource: Pick<Resource, 'raisedIn'>,
  knowledge: Pick<Knowledge, 'clears'>,
  { defaults }: Pick<GameData, 'defaults'>,
): Field[] {
  const farmland = farmlandOf(world, land, resource, knowledge);
  const farms = buildings.filter((id) => id === resource.raisedIn?.building).length;
  if (farmland.length === 0) return [];
  return Array.from({ length: farms }, (_, i) => {
    const { id, fertility } = farmland[i % farmland.length] as Region;
    return { region: id, fertility, workers: defaults.crafting.workersPerBuilding };
  });
}

/** A day of work on a field tires its soil. Where a forest stood, it is gone for good. */
export function workField(
  world: Pick<World, 'regions' | 'deposits'>,
  { region }: Field,
  data: Pick<GameData, 'defaults'>,
  { clears, steadySoil }: Pick<Knowledge, 'clears' | 'steadySoil'>,
): void {
  const land = world.regions[region];
  if (!land) throw new RangeError(`No region ${region}`);
  farm(land, data, steadySoil);
  if (!clears.has('forest') || land.mix.some(({ terrain }) => terrain === 'plains')) return;
  for (const deposit of depositsIn(world, region)) {
    if (deposit.resource === 'wood') [deposit.left, deposit.size] = [fx(0), fx(0)];
  }
}
