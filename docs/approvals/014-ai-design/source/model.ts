// A small working model of docs/AI_DESIGN.md. It checks the note's examples; it is not the game's AI.
// Every number is fixed point, with the game's own helpers.
import { add, div, fx, max, min, mul, sub } from '../../../../game/packages/data/src/fx.ts';
import type { Fx } from '../../../../game/packages/data/src/fx.ts';
import { chance } from '../../../../game/packages/sim/src/rng.ts';
import type { RngStream } from '../../../../game/packages/sim/src/rng.ts';

export { fx };
export const AREAS = ['expansion', 'exploration', 'trade', 'diplomacy', 'technology', 'culture'] as const;
export type Area = (typeof AREAS)[number];
export type Level = 'low' | 'normal' | 'high';
export type Focus = Record<Area, Level>;

/** The numbers Lucas decides. AI_DESIGN.md explains each one. */
export const RULES = {
  weight: { low: fx(0.5), normal: fx(1), high: fx(2) },
  basics: fx(2),
  order: fx(4),
  favourite: fx(1.25),
  keepGoing: fx(1.25),
  dangerDays: fx(5),
  lookAhead: fx(15),
  need: { some: fx(0.3), clear: fx(0.6), strong: fx(1) },
  close: fx(0.1),
  wantLeast: fx(0.25),
  wantMost: fx(2),
  margin: { strangers: fx(1.25), contacts: fx(1.1), partners: fx(1), allies: fx(0.9) },
};

/** 0 when `days` reaches the target, 1 when nothing is left. */
export const shortage = (days: Fx, target: Fx): Fx => sub(fx(1), min(fx(1), div(days, target)));

export interface Goal {
  id: string;
  area: Area | 'basics';
  need: Fx;
  /** The most workers it can use. */
  asks: number;
  danger?: boolean;
  /** Hard to undo: starts alone only when its area is High. */
  big?: boolean;
  ordered?: boolean;
  running?: boolean;
  favourite?: boolean;
  /** What stops it today, if anything. */
  waitsFor?: string;
}
export type Outcome = 'chosen' | 'suggested' | 'waits' | 'left out';
export type Cause = 'danger' | 'order' | 'focus' | 'need';
export interface Verdict {
  id: string;
  score: Fx;
  workers: number;
  outcome: Outcome;
  cause: Cause;
}

export function score(goal: Goal, focus: Focus, level?: Level): Fx {
  if (goal.ordered) return RULES.order;
  const weight = goal.area === 'basics' ? RULES.basics : RULES.weight[level ?? focus[goal.area]];
  let result = mul(goal.need, weight);
  if (goal.favourite) result = mul(result, RULES.favourite);
  if (goal.running) result = mul(result, RULES.keepGoing);
  return result;
}

/** Danger first, then orders, then everything else by score. Ties go to the lower id. */
const rank = (g: Goal): number => (g.danger ? 0 : g.ordered ? 1 : 2);
const goalsAtOnce = (workers: number): number => 1 + Math.trunc(workers / 10);

function sorted(goals: readonly Goal[], focus: Focus): Goal[] {
  return [...goals].sort(
    (a, b) => rank(a) - rank(b) || score(b, focus) - score(a, focus) || (a.id < b.id ? -1 : 1),
  );
}

function pick(goals: readonly Goal[], focus: Focus, workers: number): { taken: Goal[]; out: Map<string, Outcome> } {
  const danger = goals.some((g) => g.danger);
  const out = new Map<string, Outcome>();
  const taken: Goal[] = [];
  let shared = 0;
  for (const goal of sorted(goals, focus)) {
    const allowed =
      !goal.big || goal.ordered || (goal.area !== 'basics' && focus[goal.area] === 'high');
    if (goal.waitsFor || (danger && !goal.danger && (goal.ordered || goal.big))) out.set(goal.id, 'waits');
    else if (!allowed) out.set(goal.id, 'suggested');
    else if (rank(goal) === 2 && shared >= goalsAtOnce(workers)) out.set(goal.id, 'left out');
    else {
      if (rank(goal) === 2) shared += 1;
      out.set(goal.id, 'chosen');
      taken.push(goal);
    }
  }
  return { taken, out };
}

/** Splits workers by score. Nobody gets more than they ask for; what is over is shared again. */
function share(goals: readonly Goal[], focus: Focus, workers: number): Map<string, number> {
  const given = new Map(goals.map((g) => [g.id, 0]));
  let left = workers;
  let open = goals.filter((g) => g.asks > 0);
  while (left > 0 && open.length > 0) {
    const total = open.reduce((sum, g) => sum + score(g, focus), 0);
    const parts = open.map((g) => {
      const exact = left * score(g, focus);
      return { g, whole: Math.trunc(exact / total), rest: exact % total };
    });
    let spare = left - parts.reduce((sum, p) => sum + p.whole, 0);
    parts.sort((a, b) => b.rest - a.rest || (a.g.id < b.g.id ? -1 : 1));
    let used = 0;
    for (const { g, whole } of parts) {
      const wish = whole + (spare > 0 ? 1 : 0);
      if (spare > 0) spare -= 1;
      const gets = Math.min(wish, g.asks - (given.get(g.id) ?? 0));
      given.set(g.id, (given.get(g.id) ?? 0) + gets);
      used += gets;
    }
    left -= used;
    open = open.filter((g) => (given.get(g.id) ?? 0) < g.asks);
  }
  return given;
}

interface Draft {
  out: Map<string, Outcome>;
  given: Map<string, number>;
}
function draft(goals: readonly Goal[], focus: Focus, workers: number): Draft {
  const { taken, out } = pick(goals, focus, workers);
  const given = new Map<string, number>();
  let left = workers;
  for (const goal of taken.filter((g) => rank(g) < 2)) {
    const gets = Math.min(left, goal.asks);
    given.set(goal.id, gets);
    left -= gets;
  }
  for (const [id, gets] of share(taken.filter((g) => rank(g) === 2), focus, left)) given.set(id, gets);
  return { out, given };
}

export function plan(goals: readonly Goal[], focus: Focus, workers: number): { verdicts: Verdict[]; spare: number } {
  const { out, given } = draft(goals, focus, workers);
  const danger = goals.some((g) => g.danger);
  // The same day again with one area at Normal, for each area that is not.
  const other = new Map<string, Draft>();
  for (const area of AREAS) {
    if (focus[area] !== 'normal') other.set(area, draft(goals, { ...focus, [area]: 'normal' }, workers));
  }
  const verdicts = sorted(goals, focus).map((goal): Verdict => {
    const outcome = out.get(goal.id) ?? 'left out';
    const people = given.get(goal.id) ?? 0;
    const without = other.get(goal.area);
    const differs = without && (without.out.get(goal.id) !== outcome || (without.given.get(goal.id) ?? 0) !== people);
    // "Because trade is High" is only said when a Normal trade would have ended differently.
    const paused = outcome === 'waits' && danger && !goal.waitsFor;
    const cause = goal.danger || paused ? 'danger' : goal.ordered ? 'order' : differs ? 'focus' : 'need';
    return { id: goal.id, score: score(goal, focus), workers: people, outcome, cause };
  });
  return { verdicts, spare: workers - verdicts.reduce((sum, v) => sum + v.workers, 0) };
}

/** A rival's small surprise: scores within a tenth of each other can go either way. */
export function rivalPrefersSecond(first: Fx, second: Fx, luck: RngStream): boolean {
  return second >= mul(first, sub(fx(1), RULES.close)) && chance(luck, fx(0.5));
}

export interface Way {
  id: string;
  area: Area | 'basics';
  days: number;
  /** The share of the need it covers within the season, 0 to 1. */
  covers: Fx;
}
/** Weight times what it covers, over the days until it helps. */
export const wayScore = (way: Way, focus: Focus): Fx =>
  div(mul(mul(way.area === 'basics' ? RULES.basics : RULES.weight[focus[way.area]], way.covers), fx(100)), fx(way.days));

/** What one unit is worth to a civilisation: the work in it, times how much they want it. */
export function worth(amount: number, workDays: Fx, need: Fx): Fx {
  const want = add(RULES.wantLeast, mul(sub(RULES.wantMost, RULES.wantLeast), need));
  return mul(mul(fx(amount), workDays), want);
}
export function accepts(gets: Fx, gives: Fx, trust: keyof typeof RULES.margin): boolean {
  return gets >= mul(gives, RULES.margin[trust]);
}
export { add, div, max, min, mul, sub };
