import type { GameData, Resource } from '@alive/data';
import { depositsIn, kindsByResource, takeFrom } from '../deposit.ts';
import { foodLeftOn, shareOf, whereFound } from '../disasters.ts';
import { fieldsOf, workField } from '../farms.ts';
import type { Fx } from '../fx.ts';
import { add, div, fx, min, mul, sub } from '../fx.ts';
import { yieldWith } from '../gathering.ts';
import { knowledgeIn } from '../knowledge.ts';
import { strengthsOf } from '../roles.ts';
import { dayOf } from '../season.ts';
import type { Settlement } from '../settlement.ts';
import { spaceFor, storesWithRoom } from '../storage.ts';
import { putIn } from '../store.ts';
import { workedLand } from '../worked-land.ts';
import type { World } from '../world.ts';

/**
 * Gatherers bring home what they can carry in a day, faster with tools, and never more than the land
 * has left or their store has room for. What does not fit stays on the land. A place gathers in the
 * regions it covers and on free land near them. Without a store there is nowhere to bring it. What grows
 * on a farm needs a farm.
 */
export function gather(
  world: World,
  data: Pick<GameData, 'resources' | 'goods' | 'technologies' | 'deposits' | 'roles' | 'defaults'>,
): void {
  const day = dayOf(world);
  const foodLeft = foodLeftOn(world, day, data);
  const resources = new Map(data.resources.map((row) => [row.id, row]));
  const runsDown = kindsByResource(data);
  const alongside = data.resources.filter(({ comesWith }) => comesWith !== null);
  const stores = storesWithRoom(world, data);
  for (const home of world.settlements) {
    const shared = home.store === null ? undefined : stores.get(home.store);
    if (!shared) continue;
    const { store, room } = shared;
    const land = workedLand(world, home, data);
    const knowledge = knowledgeIn(world, home.civ, data);
    const strengths = strengthsOf(home, data);
    for (const job of home.jobs) {
      if (job.kind !== 'gather') continue;
      const resource = resources.get(job.resource);
      if (!resource) throw new RangeError(`No such resource: ${job.resource}`);
      const each = yieldWith(knowledge, day, resource, data);
      if (each === null || !knowsHow(world, home.civ, resource)) continue;
      const rate = mul(home.workRate, strengths.work(resource.id));
      if (resource.raisedIn) {
        let left = job.workers;
        for (const field of fieldsOf(world, home, land, resource, knowledge, data, foodLeft)) {
          const workers = Math.min(left, field.workers);
          if (workers === 0) continue;
          left -= workers;
          const grown = mul(mul(mul(each, fx(workers)), rate), field.fertility);
          putIn(store, resource.id, min(grown, spaceFor(store, resource.id, room)));
          workField(world, field, data, knowledge);
        }
        continue;
      }
      const usual = mul(mul(each, fx(job.workers)), rate);
      const carried = mul(usual, shareOf(whereFound(world, land, resource), foodLeft));
      const wanted = min(carried, spaceFor(store, resource.id, room));
      const found = runsDown.has(resource.id)
        ? takeFromLand(world, land, resource.id, wanted)
        : liesIn(world, land, resource.id)
          ? wanted
          : fx(0);
      putIn(store, resource.id, found);
      for (const extra of alongside) {
        if (extra.comesWith !== resource.id) continue;
        const along = comesAlong(found, resource, extra);
        putIn(store, extra.id, min(along, spaceFor(store, extra.id, room)));
      }
    }
  }
}

/** Some things need a technology first, such as nets for fish. Independent peoples know none yet. */
function knowsHow(
  { civilisations }: World,
  civ: Settlement['civ'],
  { technology }: Resource,
): boolean {
  if (technology === null) return true;
  return civilisations.some((row) => row.id === civ && row.technologies.includes(technology));
}

function liesIn({ regions }: World, land: readonly number[], resource: string): boolean {
  return land.some((id) => regions[id]?.resources.includes(resource));
}

/** Takes from the fullest place first, so that no part of the land is used up before the rest. */
function takeFromLand(world: World, land: readonly number[], resource: string, wanted: Fx): Fx {
  const places = land
    .flatMap((region) => depositsIn(world, region))
    .filter((deposit) => deposit.resource === resource)
    .sort((a, b) => b.left - a.left || a.id - b.id);
  return places.reduce((got, place) => add(got, takeFrom(place, sub(wanted, got))), fx(0));
}

/** What comes along with a catch, such as hides with game, in the proportion of their usual yields. */
function comesAlong(found: Fx, { perWorkerPerDay: usual }: Resource, extra: Resource): Fx {
  if (usual === null || extra.perWorkerPerDay === null) return fx(0);
  return div(mul(found, extra.perWorkerPerDay), usual);
}
