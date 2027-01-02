import type { Settlement } from '@alive/sim';
import { fx, toNumber } from '@alive/sim';
import { capital, fetched, listOf, nameOf, whoDo, withArticle } from './advisor-words.ts';
import { DESIGN } from './design-data.ts';
import type { AdvisorStatus } from './session-view.ts';
import type { Saying } from './steward-says.ts';
import type { WorldState } from './worker-session.ts';

const TECHNOLOGIES = new Map(DESIGN.technologies.map((row) => [row.id, row]));
/** As it stands in a sentence. */
const nameIn = (id: string): string =>
  (TECHNOLOGIES.get(id)?.name ?? id).toLowerCase().replaceAll("'", '’');

/** What each technology that people can learn does for them. A test checks that none is missing. */
export const NOW_WE: Readonly<Record<string, string>> = {
  agriculture: 'we can build farms and grow grain',
  basket_weaving: 'foragers carry more and our stores hold more food',
  fire_keeping: 'our food spoils more slowly',
  fishing_nets: 'we can catch fish',
  flint_knapping: 'we can make flint tools',
  foraging_lore: 'we find more berries, grapes and olives',
  hide_working: 'we can found camps on cold land',
  hunting_traps: 'our hunters bring home more game',
  prospecting: 'we can see where copper, tin, gold and iron lie',
};

/** Something the people have just learned, and what that changes. */
export const learnedText = (id: string): string =>
  `We have learned ${nameIn(id)}, so ${NOW_WE[id] ?? 'we know more'}.`;

/** What people do for the technology they want to learn next, or that it has to wait. */
export function scholarSayings({ civilisation }: WorldState, home: Settlement): Saying[] {
  const reason = home.reasons.find(({ goal }) => goal === 'learning');
  const { next } = civilisation.research;
  if (!reason || !next || reason.waitsFor.length === 0) return [];
  const { building, cause, waitsFor, workers } = reason;
  const say = (key: string, rank: number, text: string): Saying => ({
    ...{ advisor: 'Scholar', topic: 'learning', level: 'note' },
    ...{ key: `${next} ${key}`, rank, text },
  });
  if (workers === 0) {
    const text = `${capital(nameIn(next))} waits for ${listOf(waitsFor)}. Other work matters more now.`;
    return [{ ...say('waits', 1, text), waits: true }];
  }
  const materials = fetched(home, reason);
  const needs = TECHNOLOGIES.get(next)?.needs.map(({ good }) => good) ?? [];
  const work = materials
    ? `fetching ${materials} to learn it`
    : building
      ? `building ${withArticle(nameOf(building))} for it`
      : `making ${listOf(needs)} to learn it`;
  const why =
    cause === 'priority'
      ? `Technology is High and ${nameIn(next)} comes next`
      : `We want to learn ${nameIn(next)} next`;
  return [say('work', 2, `${why}, so ${whoDo(home, workers)} ${work}.`)];
}

/** The line about what people are learning. */
export function scholarStatus({ civilisation, stores, settlements }: WorldState): AdvisorStatus {
  const { technology, done, next } = civilisation.research;
  const now = TECHNOLOGIES.get(technology ?? '');
  if (now) {
    const percent = Math.min(100, Math.floor((done * 100) / now.research));
    return { text: `${now.name} is ${percent}% done.` };
  }
  const wanted = TECHNOLOGIES.get(next ?? '');
  if (!wanted) {
    const begun = settlements.some(({ reasons }) => reasons.length > 0);
    return {
      text: begun ? 'We know all we can learn for now.' : 'Getting ready for the first day.',
    };
  }
  const store = stores.find(({ id }) => id === settlements[0]?.store);
  const missing = wanted.needs.flatMap(({ good, qty }) => {
    const there = store?.goods.find((row) => row.good === good)?.amount ?? fx(0);
    const more = Math.ceil(toNumber(qty) - toNumber(there));
    return more > 0 ? [`${more} more ${nameOf(good)}`] : [];
  });
  if (missing.length > 0) return { text: `${wanted.name} needs ${missing.join(' and ')}.` };
  // What is there can be meant for a house or for tools.
  const reasons = settlements.flatMap((home) => home.reasons);
  const waits = reasons.find(({ goal }) => goal === 'learning')?.waitsFor ?? [];
  return {
    text: `${wanted.name} ${waits.length > 0 ? `waits for ${listOf(waits)}` : 'comes next'}.`,
  };
}
