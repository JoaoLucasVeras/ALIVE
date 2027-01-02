import type { GameData } from '@alive/data';
import type { Civilisation, Settling } from '../civilisation.ts';
import { add, fx } from '../fx.ts';
import { heldWell, lacksFood, placesOf } from '../places.ts';
import { foodDaysAfter, newPlaces, sendSettlers } from '../settling.ts';
import { dayOf } from '../season.ts';
import { isCrowded, stateIn } from '../spreading.ts';
import { homesByStore } from '../storage.ts';
import type { World } from '../world.ts';
import { DANGER_DAYS } from './goals.ts';

/**
 * Ten people leave to found a new place, when Expansion is High or their village is crowded (Lucas,
 * 2027-01-02). Only villages and larger places send people, one group at a time. Past what its stage
 * holds well a people goes on only on High.
 */
export function foundFarther(world: World, people: Civilisation, data: GameData): void {
  const { id, focus } = people;
  const { people: group, peopleAtHome, everyDays } = data.defaults.settlers;
  const wait = (waits: Settling['waits'], region: number | null = null): void => {
    people.settling = { left: people.settling.left, region, waits };
  };
  wait(null);
  if (world.movers.some(({ civ, kind }) => civ === id && kind === 'settlers')) return;
  const places = placesOf(world, id);
  const isHigh = focus.expansion === 'high';
  const able = places
    .filter(({ tier, people: many }) => tier !== 'camp' && many >= fx(group + peopleAtHome))
    .map((home) => ({ home, full: isCrowded(stateIn(world, home, data)) }))
    // The fullest village goes first, and then the largest.
    .sort(
      (a, b) =>
        Number(b.full) - Number(a.full) || b.home.people - a.home.people || a.home.id - b.home.id,
    );
  const [first] = able;
  if (!first) return;
  const { home, full } = first;
  const hasRoom = places.length < heldWell(people, data);
  const [best] = newPlaces(world, { civ: id, from: home.regions[0] ?? -1 }, data);
  if (!best) return wait('land');
  if (!isHigh && !hasRoom) return wait(full ? 'places' : null);
  if (!isHigh && !full) return wait('priority', best.region);
  // Too few tools or homes do not hold them back: fewer people at home need fewer of both.
  const sharing = homesByStore(world).get(home.store ?? -1) ?? [];
  if (sharing.some(lacksFood)) return wait('danger', best.region);
  const store = world.stores.find((row) => row.id === home.store);
  const eaters = sharing.reduce((sum, other) => add(sum, other.people), fx(0));
  if (!store || foodDaysAfter(store, eaters, best.days, data) < fx(DANGER_DAYS)) {
    return wait('food', best.region);
  }
  const today = dayOf(world);
  const { left } = people.settling;
  if (left !== null && today < left + everyDays) return wait('pause', best.region);
  if (sendSettlers(world, home, best, full && hasRoom ? 'full' : 'priority', data)) {
    people.settling.left = today;
  }
}
