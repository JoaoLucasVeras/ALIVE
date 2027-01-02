import type { GameData } from '@alive/data';
import type { Civilisation } from '../civilisation.ts';
import { fx } from '../fx.ts';
import { sendScout } from '../scouts.ts';
import { dayOf } from '../season.ts';
import type { World } from '../world.ts';

/**
 * Sends a scout when it is time again, as the Exploration priority has it. Survival comes first: nobody
 * leaves a place that is small or in danger. The first home that can spare somebody sends them.
 */
export function exploreFarther(world: World, people: Civilisation, data: GameData): void {
  const { focus, scouting, id } = people;
  const { everyDays, firstDay, peopleAtHome } = data.defaults.scouts;
  const isOut = world.movers.some(({ civ, kind }) => civ === id && kind === 'scout');
  if (focus.exploration === 'low' || isOut) return;
  const today = dayOf(world);
  const isTime = (days: number): boolean =>
    today >= (scouting.left === null ? firstDay : scouting.left + days);
  if (!isTime(everyDays[focus.exploration])) return;
  const homes = world.settlements.filter(
    ({ civ, people: many, reasons }) =>
      civ === id && many >= fx(peopleAtHome) && !reasons.some(({ cause }) => cause === 'danger'),
  );
  if (homes.length === 0) return;
  const cause = isTime(everyDays.normal) ? 'need' : 'priority';
  const went = homes.some((home) => sendScout(world, home, data, cause));
  scouting.nothingNew = !went;
  if (went) scouting.left = today;
}
