import { fx } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { DESIGN } from './design-data.ts';
import type { LearningState } from './session-view.ts';
import { daysFor, DOES, listed, priceOf, tellOf } from './tree-words.ts';

const row = (id: string) => {
  const found = DESIGN.technologies.find((one) => one.id === id);
  if (!found) throw new Error(`no ${id}`);
  return found;
};
/** A camp that knows how to make flint tools, near wood and animals, but far from reeds. */
const camp = (more: Partial<LearningState> = {}): LearningState => ({
  ...{ known: ['flint_knapping'], technology: null, next: 'fire_keeping', done: fx(0) },
  ...{ waitsFor: [], people: 30, perDay: fx(0.5), line: ['fire_keeping', 'hunting_traps'] },
  ...{ goods: { wood: { held: fx(3.2), from: 'land' } }, near: ['animals', 'wood'], ...more },
});

describe('what the tree says about a technology', () => {
  it('has words for everything people can learn, and for nothing else', () => {
    const offered = DESIGN.technologies.filter((one) => one.offered).map(({ id }) => id);
    expect(Object.keys(DOES).sort()).toEqual([...offered].sort());
  });

  it('takes the numbers in those words from the design data', () => {
    expect(DOES['basket_weaving']).toBe('Food stores hold 50% more, and foragers bring 10% more.');
    expect(DOES['fire_keeping']).toBe('Food spoils 25% more slowly, and they can smoke it.');
    expect(Object.values(DOES).join()).not.toMatch(/\b0%|NaN/);
  });

  it('tells what the next one waits for', () => {
    expect(tellOf(row('fire_keeping'), camp())).toMatchObject({
      standing: 'next',
      short: 'Next · 7 more wood',
      more: 'It begins once they have 7 more wood.',
    });
    const enough = { goods: { wood: { held: fx(12), from: 'land' as const } } };
    expect(tellOf(row('fire_keeping'), camp({ ...enough, waitsFor: ['wood'] })).short).toBe(
      'Next · waits for wood',
    );
    expect(tellOf(row('fire_keeping'), camp(enough)).short).toBe('Next');
  });

  it('shows how far the one being learned is', () => {
    const now = camp({ technology: 'fire_keeping', next: null, done: fx(18.9) });
    const told = tellOf(row('fire_keeping'), now);
    expect(told).toMatchObject({ standing: 'learning', percent: 63, short: 'Learning · 63%' });
    expect(told.more).toMatch(/^About 23 days to go\./);
  });

  it('says why people would not pick one', () => {
    const baskets = tellOf(row('basket_weaving'), camp());
    expect(baskets).toMatchObject({ standing: 'blocked', short: 'No reeds nearby' });
    expect(baskets.grounds.map(({ text }) => text)).toContain(
      'They need 10 reeds, and there are none near their home',
    );
    expect(tellOf(row('hunting_traps'), camp()).standing).toBe('open');
  });

  it('keeps apart what is known, closed, and not in the game yet', () => {
    expect(tellOf(row('flint_knapping'), camp()).standing).toBe('known');
    expect(tellOf(row('charcoal_burning'), camp()).standing).toBe('later');
    expect(tellOf(row('mass_media'), camp()).standing).toBe('locked');
    for (const one of DESIGN.technologies) {
      const { short, answer, grounds } = tellOf(one, camp());
      const all = [short, answer, ...grounds.map(({ text }) => text)];
      expect(all.every((text) => text.length > 0 && !text.includes('undefined'))).toBe(true);
    }
  });
});

describe('the small words of the tree', () => {
  it('counts the days at the pace of today, and only what is left', () => {
    expect(daysFor(row('fire_keeping'), camp())).toBe(60);
    expect(daysFor(row('fire_keeping'), camp({ done: fx(29.9) }))).toBe(1);
    expect(daysFor(row('hunting_traps'), camp({ perDay: fx(0) }))).toBeUndefined();
  });

  it('writes lists and prices', () => {
    expect([listed([]), listed(['a']), listed(['a', 'b', 'c'])]).toEqual(['', 'a', 'a, b and c']);
    expect(priceOf(row('fire_keeping'))).toBe('10 wood');
  });
});
