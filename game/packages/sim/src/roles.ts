import type { GameData, Role } from '@alive/data';
import type { Civilisation } from './civilisation.ts';
import type { Fx } from './fx.ts';
import { add, div, fx, mul } from './fx.ts';
import type { Settlement } from './settlement.ts';
import { workedLand } from './worked-land.ts';
import type { World } from './world.ts';

/** The role that a place takes when the player cares most about technology. */
export const LEARNING_ROLE = 'learning';

/** What the roles of a place do together. 1 is a place without any. */
export interface Strengths {
  /** How many times the usual amount its people bring home of a resource. */
  work: (resource: string) => Fx;
  building: Fx;
  growth: Fx;
  research: Fx;
}

export function strengthsOf(
  { roles }: Pick<Settlement, 'roles'>,
  data: Pick<GameData, 'roles'>,
): Strengths {
  const own = data.roles.filter(({ id }) => roles.includes(id));
  const all = (of: (role: Role) => Fx): Fx => own.reduce((sum, role) => mul(sum, of(role)), fx(1));
  return {
    work: (resource) => all(({ gathers, work }) => (gathers.includes(resource) ? work : fx(1))),
    building: all(({ building }) => building),
    growth: all(({ growth }) => growth),
    research: all(({ research }) => research),
  };
}

/** How much the land around a place speaks for each role, the best first. Equal ones go by id. */
export function rolesOfLand(
  world: Pick<World, 'size' | 'regions' | 'settlements'>,
  { technologies }: Pick<Civilisation, 'technologies'>,
  home: Settlement,
  data: Pick<GameData, 'roles' | 'defaults'>,
): { role: string; points: Fx }[] {
  const land = workedLand(world, home, data).flatMap((id) => world.regions[id] ?? []);
  const points = ({ land: grounds, rivers }: Role): Fx => {
    const counts = new Map(grounds.map((row) => [row.terrain, row.counts]));
    const sum = land.reduce((all, { mix, rivers: water }) => {
      const ground = mix.reduce(
        (part, { terrain, share }) => add(part, mul(counts.get(terrain) ?? fx(0), share)),
        fx(0),
      );
      return add(all, add(ground, water.length > 0 ? rivers : fx(0)));
    }, fx(0));
    return land.length > 0 ? div(sum, fx(land.length)) : fx(0);
  };
  return data.roles
    .filter(({ technology }) => technology === null || technologies.includes(technology))
    .map((role) => ({ role: role.id, points: points(role) }))
    .filter((row) => row.points > 0)
    .sort((a, b) => b.points - a.points || (a.role < b.role ? -1 : 1));
}
