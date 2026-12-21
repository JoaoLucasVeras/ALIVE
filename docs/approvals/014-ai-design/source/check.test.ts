import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStream } from '../../../../game/packages/sim/src/rng.ts';
import { deal, free, goals, harvest, mockupFocus, tinWays, toolNeed } from './examples.ts';
import { AREAS, fx, plan, rivalPrefersSecond, RULES, score, shortage, wayScore } from './model.ts';
import type { Focus, Goal } from './model.ts';

const of = (g: Goal[], f: Focus, w = free) => new Map(plan(g, f, w).verdicts.map((v) => [v.id, v]));
const change = (id: string, more: Partial<Goal>) => goals().map((g) => (g.id === id ? { ...g, ...more } : g));
const calm: Focus = { ...mockupFocus, expansion: 'normal' };

test('the order goals are listed in never matters', () => {
  assert.deepEqual(plan(goals().reverse(), mockupFocus, free), plan(goals(), mockupFocus, free));
});
test('every score is a whole number of thousandths', () => {
  for (const v of plan(goals(), mockupFocus, free).verdicts) assert.ok(Number.isSafeInteger(v.score));
});
test('never more workers than there are, for every crowd and every focus', () => {
  for (let w = 0; w <= 200; w++)
    for (const area of AREAS)
      for (const level of ['low', 'normal', 'high'] as const) {
        const { verdicts, spare } = plan(goals(), { ...mockupFocus, [area]: level }, w);
        assert.ok(spare >= 0);
        for (const v of verdicts) assert.ok(v.workers >= 0 && v.workers <= (goals().find((g) => g.id === v.id)?.asks ?? 0));
      }
});
test('a big step starts alone only when its area is High, or when ordered', () => {
  assert.equal(of(goals(), mockupFocus).get('claimTin')?.outcome, 'chosen');
  assert.equal(of(goals(), calm).get('claimTin')?.outcome, 'suggested');
  assert.equal(of(change('claimTin', { ordered: true }), calm).get('claimTin')?.outcome, 'chosen');
});
test('an order beats anything a focus, a favourite or a running job can reach', () => {
  const most: Goal = { id: 'x', area: 'trade', need: fx(1), asks: 1, favourite: true, running: true };
  assert.ok(score(most, mockupFocus) < RULES.order);
});
test('danger comes before an order, and the order waits', () => {
  const g = change('claimTin', { ordered: true }).map((x) => (x.id === 'food' ? { ...x, danger: true, asks: harvest.extra } : x));
  const v = of(g, calm);
  assert.equal(v.get('food')?.workers, harvest.extra);
  assert.deepEqual([v.get('claimTin')?.outcome, v.get('claimTin')?.cause], ['waits', 'danger']);
});
test('raising an area never takes workers from it', () => {
  for (const area of AREAS) {
    const total = (level: 'low' | 'normal' | 'high') => {
      const v = of(goals(), { ...mockupFocus, [area]: level });
      return goals().filter((g) => g.area === area).reduce((s, g) => s + (v.get(g.id)?.workers ?? 0), 0);
    };
    assert.ok(total('low') <= total('normal') && total('normal') <= total('high'), area);
  }
});
test('"because it is High" is only said when Normal ends differently', () => {
  for (const v of plan(goals(), mockupFocus, free).verdicts) {
    const area = goals().find((g) => g.id === v.id)?.area;
    if (!area || area === 'basics') continue;
    const w = of(goals(), { ...mockupFocus, [area]: 'normal' }).get(v.id);
    assert.equal(v.cause === 'focus', w?.outcome !== v.outcome || w?.workers !== v.workers, v.id);
  }
});
test('tin: claiming the hills is the best way, trading covers less but is sooner', () => {
  const [claim, trade] = tinWays();
  assert.ok(claim && trade && wayScore(claim, mockupFocus) > wayScore(trade, mockupFocus));
});
test('the Korran deal: yes while they are short of food, no when their stores are full', () => {
  assert.deepEqual([deal(10, 20, 4).us.yes, deal(10, 20, 4).them.yes, deal(10, 20, 8).them.yes], [true, true, false]);
});
test('shortage runs from 0 to 1', () => {
  assert.deepEqual([shortage(fx(0), fx(15)), shortage(fx(15), fx(15)), shortage(fx(99), fx(15))], [1000, 0, 0]);
  assert.ok(toolNeed > 0);
});
test('a surprise needs a close call, and the same seed gives the same one', () => {
  const run = (b: number) => { const s = createStream(7, 'ai'); return Array.from({ length: 200 }, () => rivalPrefersSecond(fx(1), fx(b), s)); };
  assert.ok(run(0.89).every((x) => !x));
  assert.ok(run(0.95).some((x) => x) && run(0.95).some((x) => !x));
  assert.deepEqual(run(0.95), run(0.95));
});
