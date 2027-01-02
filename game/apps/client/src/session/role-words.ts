import type { Civilisation, Fx, Settlement } from '@alive/sim';
import { LEARNING_ROLE, toNumber } from '@alive/sim';
import { DESIGN } from './design-data.ts';

const ROLES = new Map(DESIGN.roles.map((row) => [row.id, row]));
const FOODS = new Set(DESIGN.resources.filter(({ food }) => food).map(({ id }) => id));

export const roleName = (id: string): string => ROLES.get(id)?.name ?? id;

/** The same in the middle of a sentence. */
export const roleIn = (id: string): string => roleName(id).toLowerCase();

const percent = (times: Fx): string => `${Math.round((toNumber(times) - 1) * 100)}%`;

/** What a role gives, from the design data: "Food work brings 25% more, and 25% more children are born." */
export function roleGives(id: string): string {
  const role = ROLES.get(id);
  if (!role) return '';
  const { gathers, work, building, growth, research } = role;
  const more = (what: string, times: Fx): string[] =>
    toNumber(times) > 1 ? [what.replace('%', percent(times))] : [];
  const parts = [
    ...(gathers.length > 0 ? more(`${workOn(gathers)} brings % more`, work) : []),
    ...more('building goes % faster', building),
    ...more('% more children are born', growth),
    ...more('its people find out % more', research),
  ];
  const text = parts.join(', and ');
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

function workOn(gathers: readonly string[]): string {
  if (gathers.every((id) => FOODS.has(id))) return 'food work';
  if (gathers.every((id) => id === 'wood')) return 'cutting wood';
  return 'work on stone and ore';
}

/** The land that speaks for a role. */
const LAND: Readonly<Record<string, string>> = {
  farming: 'The plains around it',
  mining: 'The hills around it',
  timber: 'The forests around it',
};

/** Why a place has its role. */
export function roleReason(
  id: string,
  { newRole }: Pick<Settlement, 'newRole'>,
  { focus }: Pick<Civilisation, 'focus'>,
): string {
  const land = LAND[id];
  if (land) return `${land} suit this.`;
  if (id === LEARNING_ROLE && focus.technology === 'high') return 'You set Technology to High.';
  // While it changes, the line about that says why.
  return newRole?.from === id ? '' : 'The land around it suits nothing better.';
}

/** What is changing, and why: only the priority of technology does that. */
export function roleChange({ newRole }: Pick<Settlement, 'newRole'>): string | undefined {
  if (!newRole) return undefined;
  const { to, days } = newRole;
  const why = to === LEARNING_ROLE ? 'Technology is High' : 'Technology is not High any more';
  return `${why}, so it changes to ${roleIn(to)} in ${days} ${days === 1 ? 'day' : 'days'}.`;
}
