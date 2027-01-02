import type { GameData } from '@alive/data';
import { distance, idToCell } from '@alive/hex';
import type { Civilisation } from './civilisation.ts';
import type { Settlement } from './settlement.ts';
import type { World } from './world.ts';

type Rules = { defaults: Pick<GameData['defaults'], 'places'> };

/** The places of a people where somebody lives, in the order they were founded. The first is its seat. */
export const placesOf = <T extends Settlement>(
  { settlements }: { settlements: readonly T[] },
  civ: number | null,
): T[] => settlements.filter((home) => home.civ === civ && home.people > 0);

/** How many places a people holds well at the stage it has reached. */
export const heldWell = ({ stage }: Pick<Civilisation, 'stage'>, { defaults }: Rules): number =>
  defaults.places.heldWell[stage];

/**
 * The places beyond what each people holds well: those furthest from its seat, and of equal ones the
 * later. They grow more slowly (docs/STAGES_DESIGN.md).
 */
export function placesTooFar(
  world: Pick<World, 'size' | 'settlements' | 'civilisations'>,
  data: Rules,
): ReadonlySet<number> {
  const cellOf = ({ regions }: Settlement) => idToCell(world.size, regions[0] ?? 0);
  return new Set(
    world.civilisations.flatMap((people) => {
      const places = placesOf(world, people.id);
      const [seat] = places;
      const most = heldWell(people, data);
      if (!seat || places.length <= most) return [];
      const away = (home: Settlement): number => distance(cellOf(seat), cellOf(home));
      return places
        .sort((a, b) => away(a) - away(b) || a.id - b.id)
        .slice(most)
        .map(({ id }) => id);
    }),
  );
}

/** Whether the food of a place is in danger, as its people saw it this morning. */
export const lacksFood = ({ reasons }: Pick<Settlement, 'reasons'>): boolean =>
  reasons.some(({ cause, goal }) => cause === 'danger' && (goal === 'meals' || goal === 'food'));
