import type { GameData } from '@alive/data';
import type { Fx } from './fx.ts';
import { div, fx, mul, SCALE } from './fx.ts';
import type { Settlement } from './settlement.ts';

type PeopleRules = { defaults: Pick<GameData['defaults'], 'people'> };

/** How many people have a home: the tents a camp begins with stay, and each house adds room. */
export function roomFor({ buildings }: Settlement, { defaults }: PeopleRules): Fx {
  const { peoplePerHouse, peopleInTents } = defaults.people;
  const houses = buildings.filter((id) => id === 'house').length;
  return fx(peopleInTents + houses * peoplePerHouse);
}

/** How many can work, as whole people. The rest are children and elders, or away. */
export function workersOf(
  { people, away }: Pick<Settlement, 'people' | 'away'>,
  { defaults }: PeopleRules,
): number {
  const whole = fx(Math.trunc(people / SCALE));
  const grown = Math.trunc(div(mul(whole, defaults.people.workersPercent), fx(100)) / SCALE);
  return Math.max(0, grown - away);
}
