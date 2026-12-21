import type { OrderKind } from '@alive/sim';

/** Key words from mockup 0.1, checked in this order. A language model reads typed orders later. */
const KEY_WORDS: [OrderKind, RegExp][] = [
  ['gatherFood', /food|berr|gather|\beat|hung|hunt|grain|harvest|forag/],
  ['buildHuts', /\bhut|house|home|shelter|build|wood|\btree|\blog/],
  ['scoutEast', /scout|explor|smoke|\beast|stranger|look|discover|\bfog|\bmap\b|neighbo/],
];
const WAR = /attack|\bwar\b|army|fight|raid|conquer|invade/;

/** What the player typed: an order, talk of war, nothing, or something not understood. */
export function understandOrder(text: string): OrderKind | 'war' | 'nothing' | 'unclear' {
  const words = text.toLowerCase();
  if (!words.trim()) return 'nothing';
  if (WAR.test(words)) return 'war';
  return KEY_WORDS.find(([, match]) => match.test(words))?.[0] ?? 'unclear';
}
