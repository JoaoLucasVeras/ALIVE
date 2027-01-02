// What the tree says about each technology, from a real day of the game (days.ts).
import type { Technology } from '../../../../game/packages/data/src/index.ts';
import { DESIGN } from '../../../../game/apps/client/src/session/design-data.ts';
import { ALL, BANDS, BY_ID } from './layout.ts';

export interface Tried {
  known: string[]; technology: string | null; next: string | null; done: number;
  /** What they would learn one after another, if nothing changed. */
  line: string[];
  /** What one day brings. */
  perDay: number;
  /** How much of each good is there, and where more comes from. */
  goods: Record<string, { held: number; from: 'land' | 'made' | null }>;
  /** What lies near their home. */
  near: string[];
  /** Goods for the next one that other work needs first, or that are not there. */
  waitsFor: string[];
}
/** `blocked` could be learned, but its goods are nowhere near. `later` does nothing in this version yet. */
export type Standing = 'known' | 'learning' | 'next' | 'open' | 'blocked' | 'locked' | 'later';
export interface Reason { ok: boolean; text: string; /** They can get it, but do not have it yet. */ part?: true }
export interface Told { standing: Standing; short: string; answer: string; more?: string; percent?: number; reasons: Reason[] }

const THINGS = new Map([...DESIGN.resources, ...DESIGN.goods].map(({ id, name }) => [id, name.toLowerCase()]));
export const thing = (id: string): string => THINGS.get(id) ?? id;
export const number = (fixed: number): number => Math.round(fixed / 1000);
export const nice = (text: string): string => text.replaceAll("'", '’').replace(/ x2/g, ' ×2');
const listed = (all: string[], and = 'and'): string => (all.length < 2 ? (all[0] ?? '') : `${all.slice(0, -1).join(', ')} ${and} ${all.at(-1)}`);
const days = (count: number): string => (count === 1 ? '1 day' : `${count} days`);
const PLURAL = new Set(['reeds', 'berries', 'flint_tools', 'hides', 'grapes', 'olives']);
const nameOf = (id: string): string => nice(BY_ID.get(id)?.name ?? id);
const inText = (id: string): string => nameOf(id).toLowerCase();

/** What it costs, in a few words. */
export const price = ({ needs }: Technology): string => needs.map(({ good, qty }) => `${number(qty)} ${thing(good)}`).join(', ') || 'No goods';
/** The same for a small box. */
const brief = (row: Technology): string => { const all = price(row); return all.length > 23 ? `${row.needs.length} goods` : row.needsRegion ? 'Land overseas' : all === 'No goods' ? 'Only time' : all; };

function helps({ effects }: Technology, { near }: Tried): string[] | true {
  // As in the game's ai/learning.ts: only what is for something on the land can be of no use.
  const aimed = effects.flatMap((effect) => (effect.type === 'yield' || (effect.type === 'land' && effect.resources.length) ? [effect.resources] : []));
  return aimed.length < effects.length ? true : [...new Set(aimed.flat())].filter((id) => near.includes(id));
}

export const eraCount = (era: string, { known }: Tried): number => BANDS.find(({ id }) => id === era)!.technologies.filter(({ id }) => known.includes(id)).length;
/** The era before, for what opens an era. */
export const eraBefore = (era: string) => BANDS[BANDS.findIndex(({ id }) => id === era) - 1];
export const TO_OPEN = DESIGN.defaults.research.signatureAfterTechnologies;

const NONE = { held: 0, from: null };
export function tell(row: Technology, now: Tried): Told {
  const stock = (good: string) => now.goods[good] ?? NONE;
  const { id, requires, needs } = row, needed = number(row.research), missing = requires.filter((one) => !now.known.includes(one)), at = now.line.indexOf(id);
  const before: Reason = { ok: missing.length === 0, text: missing.length ? `First they need ${listed(missing.map(inText))}` : requires.length ? `They know ${listed(requires.map(inText))}` : 'It builds on nothing else' };
  const goods = needs.map(({ good, qty }): Reason => {
    const { held, from } = stock(good), want = number(qty), has = Math.min(want, Math.floor(held));
    return { ok: has >= want || from !== null, ...(has < want && from !== null && { part: true as const }), text: has >= want ? `They have the ${want} ${thing(good)}` : from === null ? `They need ${want} ${thing(good)}, and there ${PLURAL.has(good) ? 'are' : 'is'} none near their home` : `They have ${has} of ${want} ${thing(good)}, and can ${from === 'land' ? 'gather' : 'make'} the rest` };
  });
  const near = helps(row, now), use: Reason = near === true ? { ok: true, text: 'It helps them wherever they live' } : near.length ? { ok: true, text: `It helps here, with ${listed(near.map(thing))} nearby` } : { ok: false, text: 'It would not help here: nothing it is for is nearby' };
  const reasons = [before, ...goods, use], cost = brief(row), lacks = needs.filter(({ good, qty }) => stock(good).held < number(qty));
  if (now.known.includes(id)) return { standing: 'known', short: 'Known', answer: 'They know it already.', reasons: [] };
  if (!row.offered) {
    const stone = row.era === 'stone', text = stone ? 'Comes later' : cost;
    return { standing: stone ? 'later' : 'locked', short: text, answer: 'Not yet.', more: stone ? 'It does nothing in this version of the game, so nobody spends time on it. It opens together with what it is for.' : 'This era comes with a later version of the game.', reasons: [before] };
  }
  if (id === now.technology) {
    const left = Math.ceil((needed - now.done) / now.perDay);
    return { standing: 'learning', short: `Learning · ${Math.floor((now.done * 100) / needed)}%`, percent: Math.floor((now.done * 100) / needed), answer: 'They are learning it now.', more: `About ${days(left)} to go. They picked it as something that helps here, and that took the least work to get ready for.`, reasons: [] };
  }
  if (missing.length) return { standing: 'locked', short: cost, answer: 'Not yet.', more: at < 0 ? undefined : `They will want it soon after ${listed(missing.map(inText))}.`, reasons } as Told;
  const gone = needs.filter(({ good, qty }) => stock(good).from === null && stock(good).held < number(qty));
  if (gone.length) return { standing: 'blocked', short: `No ${listed(gone.map(({ good }) => thing(good)), 'or')} nearby`, answer: 'No, not where they live.', more: 'They only learn what they can try out themselves.', reasons };
  if (at === 0) {
    const fetch = lacks.map(({ good, qty }) => { const more = Math.ceil(number(qty) - stock(good).held); return `${more} more ${more === 1 && PLURAL.has(good) ? thing(good).replace(/s$/, '') : thing(good)}`; });
    if (!fetch.length && !now.technology && now.waitsFor.length) return { standing: 'next', short: `Next · waits for ${listed(now.waitsFor.map(thing))}`, answer: 'Yes, this comes next.', more: `There is enough ${listed(now.waitsFor.map(thing))}, but other work needs it first.`, reasons };
    return { standing: 'next', short: fetch.length ? `Next · ${listed(fetch)}` : 'Next', answer: 'Yes, this comes next.', more: fetch.length ? `It begins once they have ${listed(fetch)}${now.technology ? `, and know ${inText(now.technology)}` : ''}.` : now.technology ? `It begins when they know ${inText(now.technology)}.` : 'It begins tomorrow morning.', reasons };
  }
  const first = now.line.slice(0, at).filter((one) => !now.known.includes(one));
  return { standing: 'open', short: cost, answer: 'Yes, but not first.', more: `If nothing changes, ${listed(first.map(inText))} ${first.length === 1 ? 'comes' : 'come'} before it. All of these help here, so they begin with what takes the least work to get ready for.`, reasons };
}
export const KNOWN_OF = (now: Tried): number => ALL.filter(({ id }) => now.known.includes(id)).length;
/** What the ones of this version do, in plain words with the numbers of the design data. The others keep the short text of the data. */
const DOES: Record<string, string> = {
  agriculture: 'They can build farms on plains and grow grain.',
  basket_weaving: 'Food stores hold 50% more, and foragers bring 10% more.',
  fire_keeping: 'Food spoils 25% more slowly, and they can smoke it.',
  fishing_nets: 'They can catch fish along coasts, rivers and lakes.',
  flint_knapping: 'They can make flint tools.',
  foraging_lore: 'Foragers bring 50% more berries, grapes and olives.',
  hunting_traps: 'Hunters bring home 50% more animals.',
  prospecting: 'They can see where copper, tin, gold and iron lie.',
};
export const does = ({ id, effect }: Technology): string => DOES[id] ?? `${nice(effect)}.`;
