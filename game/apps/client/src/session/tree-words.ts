import type { Effect, Technology } from '@alive/data';
import { fx, toNumber } from '@alive/sim';
import { days, nameOf } from './advisor-words.ts';
import { DESIGN } from './design-data.ts';
import type { LearningState } from './session-view.ts';

/**
 * How a technology stands. `blocked` could be learned, but its goods are nowhere near. `later` does
 * nothing in this version yet.
 */
export type Standing = 'known' | 'learning' | 'next' | 'open' | 'blocked' | 'locked' | 'later';

/** One thing that speaks for or against a technology. `partly` is on its way. */
export interface Ground {
  holds: 'yes' | 'partly' | 'no';
  text: string;
}

/** What the tree says about one technology. */
export interface Told {
  standing: Standing;
  /** For its small box. */
  short: string;
  /** Whether the people would pick it. */
  answer: string;
  more?: string;
  /** While it is being learned. */
  percent?: number;
  grounds: Ground[];
}

const BY_ID = new Map(DESIGN.technologies.map((row) => [row.id, row]));
/** Something that is counted, and has a name for one of it. */
const SINGULAR: Readonly<Record<string, string>> = { flint_tools: 'flint tool', reeds: 'reed' };
/** What people speak of as many. */
const MANY = new Set(['berries', 'flint_tools', 'grapes', 'hides', 'olives', 'reeds']);
const NOTHING = { held: fx(0), from: null } as const;

/** A name or an effect from the design data, as it stands on the screen. */
export const nice = (text: string): string => text.replaceAll("'", '’').replace(/ x(?=\d)/g, ' ×');
export const technologyName = (id: string): string => nice(BY_ID.get(id)?.name ?? id);
const inText = (id: string): string => technologyName(id).toLowerCase();

/** "a", "a and b", "a, b and c". */
export const listed = (all: readonly string[], and = 'and'): string =>
  all.length < 2 ? (all[0] ?? '') : `${all.slice(0, -1).join(', ')} ${and} ${all.at(-1)}`;

/** The goods it uses up, or what it takes instead. */
export function priceOf({ needs, needsRegion }: Technology): string {
  if (needsRegion) return 'No goods, but land on another continent';
  return needs.map(({ good, qty }) => `${toNumber(qty)} ${nameOf(good)}`).join(', ') || 'No goods';
}

/** The same for a small box. */
function briefPrice(row: Technology): string {
  if (row.needsRegion) return 'Land overseas';
  if (row.needs.length === 0) return 'Only time';
  const price = priceOf(row);
  return price.length > 23 ? `${row.needs.length} goods` : price;
}

/** Whether anything of an era can be learned in this version. */
export const isPlayable = (era: string): boolean =>
  DESIGN.technologies.some((row) => row.era === era && row.offered);

const beforeIt = ({ requires }: Technology, missing: readonly string[]): Ground => {
  if (missing.length > 0) {
    return { holds: 'no', text: `First they need ${listed(missing.map(inText))}` };
  }
  const known = requires.length > 0;
  return {
    holds: 'yes',
    text: known ? `They know ${listed(requires.map(inText))}` : 'It builds on nothing else',
  };
};

function goodsFor({ needs }: Technology, { goods }: LearningState): Ground[] {
  return needs.map(({ good, qty }) => {
    const { held, from } = goods[good] ?? NOTHING;
    const [want, name] = [toNumber(qty), nameOf(good)];
    if (held >= qty) return { holds: 'yes', text: `They have the ${want} ${name}` };
    if (from === null) {
      const are = MANY.has(good) ? 'are' : 'is';
      const text = `They need ${want} ${name}, and there ${are} none near their home`;
      return { holds: 'no', text };
    }
    const rest = from === 'land' ? 'gather' : 'make';
    const has = Math.floor(toNumber(held));
    return {
      holds: 'partly',
      text: `They have ${has} of ${want} ${name}, and can ${rest} the rest`,
    };
  });
}

/** What an effect is for, when that has to lie nearby. As in the AI's own `helpsHere`. */
const aimOf = (effect: Effect): readonly string[] =>
  effect.type === 'yield' || effect.type === 'land' ? effect.resources : [];

function helpHere({ effects }: Technology, { near }: LearningState): Ground {
  if (effects.some((effect) => aimOf(effect).length === 0)) {
    return { holds: 'yes', text: 'It helps them wherever they live' };
  }
  const there = [...new Set(effects.flatMap(aimOf))].filter((id) => near.includes(id));
  return there.length > 0
    ? { holds: 'yes', text: `It helps here, with ${listed(there.map(nameOf))} nearby` }
    : { holds: 'no', text: 'It would not help here: nothing it is for is nearby' };
}

/** Days it still takes, at the pace of today. Undefined while nobody has ideas. */
export function daysFor({ id, research }: Technology, now: LearningState): number | undefined {
  if (now.perDay <= 0) return undefined;
  const done = id === (now.technology ?? now.next) ? now.done : 0;
  return Math.max(1, Math.ceil((research - done) / now.perDay));
}

/** How a technology stands with a people, and whether they would pick it. */
export function tellOf(row: Technology, now: LearningState): Told {
  const { id, requires } = row;
  const missing = requires.filter((one) => !now.known.includes(one));
  const before = beforeIt(row, missing);
  const short = briefPrice(row);
  if (now.known.includes(id)) {
    return { standing: 'known', short: 'Known', answer: 'They know it already.', grounds: [] };
  }
  if (!row.offered) return notYetBuilt(row, before);
  if (id === now.technology) return beingLearned(row, now);
  const help = helpHere(row, now);
  const grounds = [before, ...goodsFor(row, now), help];
  if (missing.length > 0) return { standing: 'locked', short, answer: 'Not yet.', grounds };
  if (id === (now.next ?? now.line[0])) return comesNext(row, now, grounds);
  const at = now.line.indexOf(id);
  if (at < 0) {
    const gone = row.needs.filter(({ good, qty }) => {
      const { held, from } = now.goods[good] ?? NOTHING;
      return from === null && held < qty;
    });
    return {
      standing: 'blocked',
      short: `No ${listed(
        gone.map(({ good }) => nameOf(good)),
        'or',
      )} nearby`,
      answer: 'No, not where they live.',
      more: 'They only learn what they can try out themselves.',
      grounds,
    };
  }
  const first = now.line.slice(0, at).filter((one) => one !== now.technology);
  const come = `If nothing changes, ${listed(first.map(inText))} ${first.length === 1 ? 'comes' : 'come'} before it.`;
  const why =
    help.holds === 'yes'
      ? 'All of these help here, so they begin with what takes the least work to get ready for.'
      : 'What helps where they live comes first.';
  return {
    standing: 'open',
    short,
    answer: 'Yes, but not first.',
    more: `${come} ${why}`,
    grounds,
  };
}

function notYetBuilt(row: Technology, before: Ground): Told {
  const playable = isPlayable(row.era);
  return {
    standing: playable ? 'later' : 'locked',
    short: playable ? 'Comes later' : briefPrice(row),
    answer: 'Not yet.',
    more: playable
      ? 'It does nothing in this version of the game, so nobody spends time on it. It opens together with what it is for.'
      : 'This era comes with a later version of the game.',
    grounds: [before],
  };
}

function beingLearned(row: Technology, now: LearningState): Told {
  const percent = Math.min(100, Math.floor((now.done * 100) / row.research));
  const left = daysFor(row, now);
  const why =
    helpHere(row, now).holds === 'yes'
      ? 'They picked it as something that helps here, and that took the least work to get ready for.'
      : 'They picked it because it took the least work to get ready for.';
  return {
    standing: 'learning',
    short: `Learning · ${percent}%`,
    percent,
    answer: 'They are learning it now.',
    more: left === undefined ? why : `About ${days(left)} to go. ${why}`,
    grounds: [],
  };
}

function comesNext({ needs }: Technology, now: LearningState, grounds: Ground[]): Told {
  const fetch = needs.flatMap(({ good, qty }) => {
    const more = Math.ceil(toNumber(qty) - toNumber((now.goods[good] ?? NOTHING).held));
    return more > 0
      ? [`${more} more ${more === 1 ? (SINGULAR[good] ?? nameOf(good)) : nameOf(good)}`]
      : [];
  });
  const told = { standing: 'next', answer: 'Yes, this comes next.', grounds } as const;
  const waits = listed(now.waitsFor.map(nameOf));
  const after = now.technology ? `know ${inText(now.technology)}` : undefined;
  if (fetch.length > 0) {
    const more = `It begins once they have ${listed(fetch)}${after ? `, and ${after}` : ''}.`;
    return { ...told, short: `Next · ${listed(fetch)}`, more };
  }
  if (after) return { ...told, short: 'Next', more: `It begins when they ${after}.` };
  if (waits) {
    const more = `There is enough ${waits}, but other work needs it first.`;
    return { ...told, short: `Next · waits for ${waits}`, more };
  }
  return { ...told, short: 'Next', more: 'It begins when nothing more urgent is in the way.' };
}

/** By how much an effect of this technology multiplies something, as a percentage more or less. */
function percentOf(id: string, pick: (effect: Effect) => number | undefined): number {
  const [times = fx(1)] = (BY_ID.get(id)?.effects ?? []).flatMap((effect) => pick(effect) ?? []);
  return Math.round(Math.abs(times - fx(1)) / 10);
}
const moreOf = (id: string): number =>
  percentOf(id, (effect) => (effect.type === 'yield' ? effect.multiplier : undefined));
const roomOf = (id: string): number =>
  percentOf(id, (effect) => (effect.type === 'storage' ? effect.foodRoomMultiplier : undefined));
const freshOf = (id: string): number =>
  percentOf(id, (effect) => (effect.type === 'storage' ? effect.spoilageMultiplier : undefined));

/** What each technology that people can learn does, in plain words. A test checks that none is missing. */
export const DOES: Readonly<Record<string, string>> = {
  agriculture: 'They can build farms on plains and grow grain.',
  basket_weaving: `Food stores hold ${roomOf('basket_weaving')}% more, and foragers bring ${moreOf('basket_weaving')}% more.`,
  fire_keeping: `Food spoils ${freshOf('fire_keeping')}% more slowly, and they can smoke it.`,
  fishing_nets: 'They can catch fish along coasts, rivers and lakes.',
  flint_knapping: 'They can make flint tools.',
  foraging_lore: `Foragers bring ${moreOf('foraging_lore')}% more berries, grapes and olives.`,
  hide_working: 'They can found new camps on cold land.',
  hunting_traps: `Hunters bring home ${moreOf('hunting_traps')}% more animals.`,
  prospecting: 'They can see where copper, tin, gold and iron lie.',
};
/** The others keep the short text of the design data. */
export const whatItDoes = ({ id, effect }: Technology): string => DOES[id] ?? `${nice(effect)}.`;
