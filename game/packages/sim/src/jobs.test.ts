import * as rng from '@alive/data/rng';
import { describe, expect, it } from 'vitest';
import type { Fx } from './fx.ts';
import { fx } from './fx.ts';
import type { Job, WorkPlan } from './jobs.ts';
import { shareWorkers } from './jobs.ts';

const JOBS: Job[] = [
  { kind: 'gather', resource: 'berries' },
  { kind: 'gather', resource: 'wood' },
  { kind: 'craft', building: 'knappers_hut' },
  { kind: 'build' },
  { kind: 'haul' },
  { kind: 'learn' },
];
const planOf = (...shares: number[]): WorkPlan =>
  shares.map((share, i) => ({
    ...(JOBS[i] ?? { kind: 'gather', resource: `r${i}` }),
    share: fx(share),
  }));
/** The workers of each job of the plan, with 0 for the jobs that got nobody. */
function counts(workers: number, plan: WorkPlan): number[] {
  const given = shareWorkers(workers, plan);
  return plan.map((row) => given.find((job) => nameOf(job) === nameOf(row))?.workers ?? 0);
}
function nameOf(job: Job): string {
  if (job.kind === 'gather') return `gather ${job.resource}`;
  return job.kind === 'craft' ? `craft ${job.building}` : job.kind;
}
const sum = (all: readonly number[]): number => all.reduce((a, b) => a + b, 0);

/** 2,000 plans of 1 to 12 jobs, some of them with a share of nothing. */
function manyPlans(): { workers: number; plan: WorkPlan }[] {
  const luck = rng.createStream(43, 'plans');
  return Array.from({ length: 2000 }, () => {
    const shares = Array.from(
      { length: 1 + rng.int(luck, 12) },
      () => rng.int(luck, 6) * rng.int(luck, 700),
    );
    const plan = planOf(...shares).map((row, i) => ({ ...row, share: (shares[i] ?? 0) as Fx }));
    return { workers: rng.int(luck, 200), plan };
  });
}

describe('sharing out the workers', () => {
  it('gives exact shares exactly', () => {
    expect(shareWorkers(6, planOf(3, 2, 0, 1))).toEqual([
      { kind: 'gather', resource: 'berries', workers: 3 },
      { kind: 'gather', resource: 'wood', workers: 2 },
      { kind: 'build', workers: 1 },
    ]);
    expect(counts(140, planOf(50, 25, 25))).toEqual([70, 35, 35]);
  });

  it.each([
    // Three equal shares of 10 are 3.33 each: the earliest gets the one that is over.
    [10, [1, 1, 1], [4, 3, 3]],
    [11, [1, 1, 1], [4, 4, 3]],
    // 3.6 and four times 0.6: rounding each would need 8 people.
    [6, [60, 10, 10, 10, 10], [3, 1, 1, 1, 0]],
    // 4.2 and four times 0.45: rounding each would leave two people without a job.
    [6, [70, 7.5, 7.5, 7.5, 7.5], [5, 1, 0, 0, 0]],
  ])('%i workers for shares %j', (workers, shares, expected) => {
    expect(counts(workers, planOf(...shares))).toEqual(expected);
  });

  it('counts only how large the shares are next to each other', () => {
    expect(counts(17, planOf(0.002, 0.001))).toEqual(counts(17, planOf(60, 30)));
  });

  it('with too few workers, the largest shares come first, and then the earliest', () => {
    const plan = planOf(1, 5, 1, 3);
    expect(counts(0, plan)).toEqual([0, 0, 0, 0]);
    expect(counts(1, plan)).toEqual([0, 1, 0, 0]);
    expect(counts(2, plan)).toEqual([0, 1, 0, 1]);
    expect(counts(1, planOf(2, 2))).toEqual([1, 0]);
  });

  it('gives nobody a job without a plan, or with shares of nothing', () => {
    expect(shareWorkers(6, [])).toEqual([]);
    expect(shareWorkers(6, planOf(0, 0))).toEqual([]);
    expect(counts(6, planOf(0, 1))).toEqual([0, 6]);
  });

  it('always adds up to all the workers, never more or fewer', () => {
    for (const { workers, plan } of manyPlans()) {
      const total = sum(plan.map(({ share }) => share));
      expect(sum(counts(workers, plan))).toBe(total > 0 ? workers : 0);
    }
  });

  it('gives what handing them out one by one gives', () => {
    for (const { workers, plan } of manyPlans().slice(0, 500)) {
      if (plan.every(({ share }) => share === 0)) continue;
      const slow = plan.map(() => 0);
      for (let i = 0; i < workers; i++) {
        const claims = plan.map(({ share }, job) => share / (2 * (slow[job] ?? 0) + 1));
        const next = claims.indexOf(Math.max(...claims));
        slow[next] = (slow[next] ?? 0) + 1;
      }
      expect(counts(workers, plan)).toEqual(slow);
    }
  });

  it('one more worker never takes somebody away from another job', () => {
    for (const { plan } of manyPlans().slice(0, 100)) {
      let before = counts(0, plan);
      for (let workers = 1; workers < 60; workers++) {
        const now = counts(workers, plan);
        now.forEach((count, i) => expect(count).toBeGreaterThanOrEqual(before[i] ?? 0));
        before = now;
      }
    }
  });

  it('refuses what is no number of workers, and no share', () => {
    for (const odd of [-1, 1.5, NaN]) {
      expect(() => shareWorkers(odd, planOf(1))).toThrow(RangeError);
      expect(() => shareWorkers(1, [{ kind: 'build', share: odd as Fx }])).toThrow(RangeError);
    }
  });
});
