import type { GameData, Resource } from '@alive/data';
import { depositsIn, kindsByResource, takeFrom } from '../deposit.ts';
import type { Fx } from '../fx.ts';
import { add, div, fx, min, mul, sub } from '../fx.ts';
import { yieldOn } from '../gathering.ts';
import { dayOf } from '../season.ts';
import type { Settlement } from '../settlement.ts';
import { homesByStore, roomOf, spaceFor } from '../storage.ts';
import { putIn } from '../store.ts';
import type { World } from '../world.ts';

/**
 * Gatherers bring home what they can carry in a day, faster with tools, and never more than the land
 * has left or their store has room for. What does not fit stays on the land. A place gathers in the
 * regions it covers. Without a store there is nowhere to bring it.
 */
export function gather(
  world: World,
  data: Pick<GameData, 'resources' | 'goods' | 'deposits' | 'defaults'>,
): void {
  const day = dayOf(world);
  const resources = new Map(data.resources.map((row) => [row.id, row]));
  const runsDown = kindsByResource(data);
  const alongside = data.resources.filter(({ comesWith }) => comesWith !== null);
  const homes = homesByStore(world);
  const stores = new Map(
    world.stores.map((store) => [
      store.id,
      { store, room: roomOf(world, homes.get(store.id) ?? [], data) },
    ]),
  );
  for (const home of world.settlements) {
    const shared = home.store === null ? undefined : stores.get(home.store);
    if (!shared) continue;
    const { store, room } = shared;
    for (const job of home.jobs) {
      if (job.kind !== 'gather') continue;
      const resource = resources.get(job.resource);
      if (!resource) throw new RangeError(`No such resource: ${job.resource}`);
      const each = yieldOn(day, resource, data);
      if (each === null || !knowsHow(world, home, resource)) continue;
      const carried = mul(mul(each, fx(job.workers)), home.workRate);
      const wanted = min(carried, spaceFor(store, resource.id, room));
      const found = runsDown.has(resource.id)
        ? takeNear(world, home, resource.id, wanted)
        : liesNear(world, home, resource.id)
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
function knowsHow(world: World, { civ }: Settlement, { technology }: Resource): boolean {
  if (technology === null) return true;
  const people = world.civilisations.find(({ id }) => id === civ);
  return people?.technologies.includes(technology) ?? false;
}

function liesNear({ regions }: World, home: Settlement, resource: string): boolean {
  return home.regions.some((id) => regions[id]?.resources.includes(resource));
}

/** Takes from the fullest place first, so that no part of the land is used up before the rest. */
function takeNear(world: World, home: Settlement, resource: string, wanted: Fx): Fx {
  const places = home.regions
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
