import type { GameData } from '@alive/data';
import { neighbourIds } from '@alive/hex';
import type { Civilisation } from '../civilisation.ts';
import { fx } from '../fx.ts';
import { LEARNING_ROLE, rolesOfLand } from '../roles.ts';
import type { RoleChange, Settlement } from '../settlement.ts';
import type { NextTier } from '../tiers.ts';
import { foodDaysIn, nextTier, tierRow } from '../tiers.ts';
import type { World } from '../world.ts';

/**
 * A place with enough people and everything else becomes larger, one tier a day at most, and never
 * smaller again. From a village on it is good at something. Independent peoples stay as they are.
 */
export function growTiers(world: World, data: GameData): void {
  for (const home of world.settlements) {
    const people = world.civilisations.find(({ id }) => id === home.civ);
    if (!people) continue;
    const next = nextTierIn(world, people, home, data);
    if (next && home.people >= fx(next.people) && next.needs.every(({ done }) => done)) {
      home.tier = next.tier;
    }
    settleRoles(world, people, home, data);
  }
}

/** What a place needs to become larger, and what it has of that today. */
export function nextTierIn(
  world: World,
  { id, technologies }: Civilisation,
  home: Settlement,
  data: GameData,
): NextTier | null {
  const beside = new Set(home.regions.flatMap((region) => neighbourIds(world.size, region)));
  const besideOwned = [...beside].filter(
    (region) => !home.regions.includes(region) && world.regions[region]?.owner === id,
  ).length;
  return nextTier(
    home,
    { foodDays: foodDaysIn(world, home, data), technologies, besideOwned },
    data,
  );
}

/**
 * A new role is taken at once, for the land around the place, or Learning where technology matters
 * most. Afterwards only that priority changes it, never the land alone, and a change takes a year.
 */
function settleRoles(world: World, people: Civilisation, home: Settlement, data: GameData): void {
  const slots = tierRow(home, data)?.roles ?? 0;
  if (slots === 0) return;
  if (home.roles.length < slots) {
    const open = wishes(world, people, home, data).find((role) => !home.roles.includes(role));
    // One that it is changing to already is taken now, and the change is over.
    if (open !== undefined) home.roles = [...home.roles, open];
  }
  const wanted = changeWanted(world, people, home, data);
  const now = home.newRole;
  if (!wanted) home.newRole = null;
  else if (now?.from !== wanted.from || now.to !== wanted.to) home.newRole = wanted;
  else if (now.days > 1) home.newRole = { ...now, days: now.days - 1 };
  else {
    home.roles = home.roles.map((role) => (role === now.from ? now.to : role));
    home.newRole = null;
  }
}

/** Every role a place could take, the best first. Learning is for those the land offers nothing, too. */
function wishes(world: World, people: Civilisation, home: Settlement, data: GameData): string[] {
  const land = rolesOfLand(world, people, home, data).map(({ role }) => role);
  return people.focus.technology === 'high' ? [LEARNING_ROLE, ...land] : [...land, LEARNING_ROLE];
}

function changeWanted(
  world: World,
  people: Civilisation,
  home: Settlement,
  data: GameData,
): RoleChange | null {
  const learns = home.roles.includes(LEARNING_ROLE);
  const should = people.focus.technology === 'high';
  const days = data.defaults.roleChangeDays;
  if (learns === should) return null;
  if (should) {
    const from = home.roles.at(-1);
    return from === undefined ? null : { from, to: LEARNING_ROLE, days };
  }
  const to = rolesOfLand(world, people, home, data).find(({ role }) => !home.roles.includes(role));
  return to ? { from: LEARNING_ROLE, to: to.role, days } : null;
}
