import type { Fx } from './fx.ts';

/** The kinds of work, in the order the panel lists them. */
export const JOB_KINDS = ['gather', 'craft', 'build', 'road', 'haul', 'learn'] as const;
export type JobKind = (typeof JOB_KINDS)[number];

/** Work somebody can do: gathering one resource, crafting one kind of good, or one of the others. */
export type Job =
  | { kind: 'gather'; resource: string }
  | { kind: 'craft'; recipe: string }
  | { kind: 'build' | 'road' | 'haul' | 'learn' };

/**
 * What a place wants done, the most important first, each job once. Only how large a share is next to
 * the others counts: 2 and 1 mean the same as 60 and 30.
 */
export type WorkPlan = (Job & { share: Fx })[];
export type Workers = Job & { workers: number };

/**
 * Turns the shares of a plan into whole workers. Everybody gets a job as long as the plan has one, and
 * nobody gets two. Jobs without workers are left out.
 *
 * It gives what handing out the workers one by one would give, each to the job that is furthest behind
 * its share, and to the earlier one when two are equally far. So one more worker never takes somebody
 * away from another job, and people do not switch back and forth as a place grows.
 */
export function shareWorkers(workers: number, plan: WorkPlan): Workers[] {
  if (!Number.isSafeInteger(workers) || workers < 0) {
    throw new RangeError(`Not a number of workers: ${workers}`);
  }
  for (const { share } of plan) {
    if (!Number.isSafeInteger(share) || share < 0) throw new RangeError(`Not a share: ${share}`);
  }
  const total = plan.reduce((sum, { share }) => sum + share, 0);
  if (total === 0) return [];
  // Rounding each share gets within a few workers of the answer. The rest is put right one by one.
  const counts = plan.map(({ share }) => Math.trunc((2 * workers * share + total) / (2 * total)));
  let left = workers - counts.reduce((sum, count) => sum + count, 0);
  for (; left > 0; left--) change(counts, furthestBehind(plan, counts), 1);
  for (; left < 0; left++) change(counts, furthestAhead(plan, counts), -1);
  return plan.flatMap(({ share, ...job }, i) => {
    const count = counts[i] ?? 0;
    return share > 0 && count > 0 ? [{ ...job, workers: count }] : [];
  });
}

function change(counts: number[], at: number, by: 1 | -1): void {
  counts[at] = (counts[at] ?? 0) + by;
}

/** The job that is next to get a worker. */
function furthestBehind(plan: WorkPlan, counts: readonly number[]): number {
  return plan.reduce((best, _, i) => (compare(plan, counts, i, best, 1) > 0 ? i : best), 0);
}

/** The job that got the last worker, when they are handed out one by one. */
function furthestAhead(plan: WorkPlan, counts: readonly number[]): number {
  const staffed = plan.map((_, i) => i).filter((i) => (counts[i] ?? 0) > 0);
  return staffed.reduce((last, i) => (compare(plan, counts, i, last, -1) <= 0 ? i : last));
}

/**
 * Above zero when job `a` has the stronger claim to one worker, zero when both claims are equal. A claim
 * is the share divided by twice the workers, plus one for the next worker or minus one for the last. It
 * is compared without dividing, so nothing is rounded.
 */
function compare(
  plan: WorkPlan,
  counts: readonly number[],
  a: number,
  b: number,
  step: 1 | -1,
): number {
  const share = (i: number): number => plan[i]?.share ?? 0;
  const divisor = (i: number): number => 2 * (counts[i] ?? 0) + step;
  return share(a) * divisor(b) - share(b) * divisor(a);
}
