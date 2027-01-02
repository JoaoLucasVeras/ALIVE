import type { GameData, Resource } from '@alive/data';
import { depositsIn } from './deposit.ts';
import { farm } from './farmland.ts';
import type { Fx } from './fx.ts';
import { fx, mul } from './fx.ts';
import type { Knowledge } from './knowledge.ts';
import type { Region } from './region.ts';
import type { Settlement } from './settlement.ts';
import type { World } from './world.ts';

/** The land that one farm works today. */
export interface Field {
  region: number;
  /** How much of a full harvest the land gives: its soil, and what a drought or flood leaves. */
  fertility: Fx;
  /** How many people can work there. */
  workers: number;
}

/** A day without a drought or a flood. */
const USUAL: ReadonlyMap<number, Fx> = new Map();

/** Whether there can be fields in a region: it has the right ground, or ground that can be cleared. */
function canFarm(
  { mix }: Region,
  ground: readonly string[],
  { clears }: Pick<Knowledge, 'clears'>,
): 'now' | 'cleared' | undefined {
  if (mix.some(({ terrain }) => ground.includes(terrain))) return 'now';
  return mix.some(({ terrain }) => clears.has(terrain)) ? 'cleared' : undefined;
}

/**
 * The land near a place that can have fields, the best harvest first. Nobody clears land needlessly.
 * Land that the place covers gives half, so its people only farm there when no other is near.
 * `foodLeft` is what a drought or a flood leaves today.
 */
export function farmlandOf(
  { regions }: Pick<World, 'regions'>,
  { regions: covered }: Pick<Settlement, 'regions'>,
  land: readonly number[],
  { raisedIn }: Pick<Resource, 'raisedIn'>,
  knowledge: Pick<Knowledge, 'clears'>,
  { defaults }: { defaults: Pick<GameData['defaults'], 'spreading'> },
  foodLeft: ReadonlyMap<number, Fx> = USUAL,
): Omit<Field, 'workers'>[] {
  if (!raisedIn) return [];
  const near = land.flatMap((id) => regions[id] ?? []);
  const which = (how: 'now' | 'cleared'): Region[] =>
    near.filter((region) => canFarm(region, raisedIn.ground, knowledge) === how);
  const open = which('now');
  const all = open.length > 0 ? open : which('cleared');
  const around = all.filter(({ id }) => !covered.includes(id));
  const { coveredLandMultiplier } = defaults.spreading;
  return (around.length > 0 ? around : all)
    .map(({ id, fertility }) => {
      const harvest = mul(fertility, foodLeft.get(id) ?? fx(1));
      const isCovered = covered.includes(id);
      return { region: id, fertility: isCovered ? mul(harvest, coveredLandMultiplier) : harvest };
    })
    .sort((a, b) => b.fertility - a.fertility || a.region - b.region);
}

/**
 * Where the farms of a place are worked today. Each takes another region as long as there is one, the most
 * fertile first, so that tired soil can rest.
 */
export function fieldsOf(
  world: Pick<World, 'regions'>,
  home: Pick<Settlement, 'buildings' | 'regions'>,
  land: readonly number[],
  resource: Pick<Resource, 'raisedIn'>,
  knowledge: Pick<Knowledge, 'clears'>,
  data: Pick<GameData, 'defaults'>,
  foodLeft: ReadonlyMap<number, Fx> = USUAL,
): Field[] {
  const farmland = farmlandOf(world, home, land, resource, knowledge, data, foodLeft);
  const farms = home.buildings.filter((id) => id === resource.raisedIn?.building).length;
  if (farmland.length === 0) return [];
  return Array.from({ length: farms }, (_, i) => {
    const field = farmland[i % farmland.length] as (typeof farmland)[number];
    return { ...field, workers: data.defaults.crafting.workersPerBuilding };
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
