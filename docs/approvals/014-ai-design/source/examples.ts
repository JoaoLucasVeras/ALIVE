// The three examples of AI_DESIGN.md. People, stores and trust come from mockup 0.1, rates from the game data.
import { accepts, add, div, fx, mul, plan, RULES, shortage, sub, wayScore, worth } from './model.ts';
import type { Focus, Goal, Way } from './model.ts';

const { need } = RULES;
export const people = 162 + 58 + 14;
export const workers = Math.trunc((people * 60) / 100);
const eaten = mul(fx(people), fx(0.4));
const fishers = 14;
const fish = mul(fx(fishers), fx(1.5));
const farmers = Math.ceil(sub(eaten, fish) / mul(fx(2), fx(1.5)));
export const free = workers - fishers - farmers - 11;
export const foodDays = div(fx(188 + 96 + 128), eaten);
export const foodNeed = shortage(foodDays, fx(8));
export const wear = div(fx(workers), fx(45));
export const toolDays = div(fx(22), wear);
export const toolNeed = shortage(toolDays, RULES.lookAhead);
export const seasonNeed = mul(sub(RULES.lookAhead, toolDays), wear);
export const facts = { people, workers, fishers, farmers, free, eaten, foodDays, foodNeed, wear, toolDays, toolNeed, seasonNeed };

export const mockupFocus: Focus = {
  expansion: 'high', exploration: 'normal', trade: 'high', diplomacy: 'normal', technology: 'low', culture: 'normal',
};

export const goals = (): Goal[] => [
  { id: 'tools', area: 'basics', need: toolNeed, asks: 7 },
  { id: 'food', area: 'basics', need: foodNeed, asks: 40 },
  { id: 'homes', area: 'basics', need: need.some, asks: 20 },
  { id: 'claimTin', area: 'expansion', need: need.strong, asks: 10, big: true },
  { id: 'tradeTin', area: 'trade', need: need.strong, asks: 2 },
  { id: 'border', area: 'diplomacy', need: need.clear, asks: 5 },
  { id: 'wheel', area: 'technology', need: need.clear, asks: 15, waitsFor: '20 bronze' },
  { id: 'learn', area: 'technology', need: need.some, asks: 40 },
  { id: 'scoutNorth', area: 'exploration', need: need.some, asks: 6 },
  { id: 'festival', area: 'culture', need: need.some, asks: 20 },
];

export const tinWays = (): Way[] => [
  { id: 'claimTin', area: 'expansion', days: 30, covers: fx(1) },
  { id: 'tradeTin', area: 'trade', days: 18, covers: div(fx(10), seasonNeed) },
];

/** The harvest fails: only the fish are left. 60 people then forage berries. */
const loss = sub(eaten, fish);
const dayOne = sub(fx(412), loss);
const gain = sub(add(fish, mul(fx(60), mul(fx(1.2), fx(1.5)))), eaten);
export const harvest = {
  loss, lasts: div(fx(412), loss), dayOne, dayOneLasts: div(dayOne, loss), extra: 60 - farmers, gain,
  pause: Math.ceil(sub(mul(eaten, RULES.dangerDays), dayOne) / gain),
};

const tinWork = div(fx(1), fx(0.3));
const grainWork = fx(0.5);
/** The deal of mockup 0.1: Korran gives `tin`, we give `grain`. */
export function deal(tin: number, grain: number, korranFoodDays: number, ourToolNeed = toolNeed) {
  const korranFood = shortage(fx(korranFoodDays), fx(8));
  const us = { gets: worth(tin, tinWork, ourToolNeed), gives: worth(grain, grainWork, foodNeed) };
  const them = { gets: worth(grain, grainWork, korranFood), gives: worth(tin, tinWork, fx(0)) };
  return { us: { ...us, yes: accepts(us.gets, us.gives, 'contacts') }, them: { ...them, yes: accepts(them.gets, them.gives, 'contacts') } };
}
export const show = () => {
  const n = (x: number) => x / 1000;
  console.log('facts', facts, harvest);
  const table = (title: string, g: Goal[], focus: Focus, w = free) => {
    const p = plan(g, focus, w);
    console.log(`\n${title}: ${w} free, ${p.spare} over`);
    for (const v of p.verdicts) console.log(v.id.padEnd(12), n(v.score), v.outcome, v.workers, v.cause);
  };
  table('mockup focus', goals(), mockupFocus);
  table('expansion normal', goals(), { ...mockupFocus, expansion: 'normal' });
  table('technology high, trade normal', goals(), { ...mockupFocus, trade: 'normal', technology: 'high' });
  const ordered = goals().map((g) => (g.id === 'claimTin' ? { ...g, ordered: true } : g));
  table('order on normal', ordered, { ...mockupFocus, expansion: 'normal' });
  table('order, food danger', ordered.map((g) => (g.id === 'food' ? { ...g, danger: true, need: fx(1), asks: harvest.extra } : g)), { ...mockupFocus, expansion: 'normal' });
  for (const f of [mockupFocus, { ...mockupFocus, expansion: 'normal' as const }]) console.log(tinWays().map((w) => [w.id, n(wayScore(w, f)), n(w.covers)]));
  for (const d of [2, 4, 8]) console.log('korran food days', d, JSON.stringify(deal(10, 20, d)));
  for (const g of [20, 25, 30, 40, 60, 80]) console.log(g, 'grain, full stores', JSON.stringify(deal(10, g, 8)));
};
if (globalThis.process?.argv[2] === 'show') show();
