import type { GameData } from '@alive/data';
import type { Fx } from '../fx.ts';
import { fx } from '../fx.ts';
import { ideasToday } from '../systems/research.ts';
import type { World } from '../world.ts';
import { nextToLearn } from './learning.ts';
import { look } from './look.ts';
import { Supplies } from './supplies.ts';

/** Something a technology needs, as the people see it from home. */
export interface GoodInSight {
  held: Fx;
  /** Where more comes from: the land nearby, or their own hands. Null when there is no way to get it. */
  from: 'land' | 'made' | null;
}

/** What a people would learn from here on, and what that depends on. */
export interface LearningOutlook {
  /** What they would learn after the one they are learning now, one after another, if nothing changed. */
  line: string[];
  /** What a day like today adds to what they are learning. */
  perDay: Fx;
  /** What the technologies that can be learned in this version need, by good. */
  goods: Record<string, GoodInSight>;
  /** Resources that lie near their home. Sorted. */
  near: string[];
}

/**
 * Looks ahead for the technology tree, with the same rules by which people choose. It only reads the
 * world: nobody acts on it. Undefined for a people without a home.
 */
export function learningOutlook(
  world: World,
  id: number,
  data: GameData,
): LearningOutlook | undefined {
  const people = world.civilisations[id];
  const home = world.settlements.find(({ civ }) => civ === id);
  if (!people || !home) return undefined;
  const here = look(world, people, home, data);
  const supplies = new Supplies(here, data);
  const { technology, next } = people.research;

  const line: string[] = [];
  let known = [...people.technologies, ...(technology ? [technology] : [])];
  // What they already fetch goods for stays the first.
  let wanted = next !== null && !known.includes(next) ? next : null;
  for (;;) {
    const research = { technology: null, done: fx(0), next: wanted };
    const one = nextToLearn({ ...here, known: new Set(known), research }, data);
    if (one === null) break;
    line.push(one);
    known = [...known, one];
    wanted = null;
  }

  const needed = data.technologies
    .filter(({ offered }) => offered)
    .flatMap(({ needs }) => needs.map(({ good }) => good));
  const goods = [...new Set(needed)].sort().map((good): [string, GoodInSight] => {
    const grows = here.sources.some(({ resource }) => resource.id === good);
    const from = grows ? 'land' : supplies.canGet(good) ? 'made' : null;
    return [good, { held: here.held(good), from }];
  });
  return {
    line,
    // Reading uses up tablets, so it happens with a copy of the stores.
    perDay: ideasToday(
      {
        ...world,
        stores: world.stores.map(({ id, goods: held }) => ({
          id,
          goods: held.map((good) => ({ ...good })),
        })),
      },
      people,
      data,
    ),
    goods: Object.fromEntries(goods),
    near: [...here.lying].sort(),
  };
}
