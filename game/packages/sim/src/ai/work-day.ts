import type { Job, WorkPlan } from '../jobs.ts';
import type { Fx } from '../fx.ts';
import { fx, max, min, mul, sub } from '../fx.ts';
import type { Look, Source } from './look.ts';
import type { Task } from './supplies.ts';
import { timesInto } from './supplies.ts';

/** Food that somebody still has to gather. */
export interface Want {
  food: Fx;
}

const keyOf = (job: Job): string =>
  job.kind === 'gather'
    ? `gather ${job.resource}`
    : job.kind === 'craft'
      ? `craft ${job.recipe}`
      : job.kind;

/** Hands out the workers of one day, and never sends more to a place than can be of use there. */
export class WorkDay {
  readonly #look: Look;
  readonly #jobs = new Map<string, { job: Job; workers: number }>();
  #left: number;

  constructor(look: Look) {
    this.#look = look;
    this.#left = look.workers;
  }

  /** Workers without a job. */
  get left(): number {
    return this.#left;
  }

  /** The jobs so far. What was handed out first is the most important. */
  get plan(): WorkPlan {
    return [...this.#jobs.values()].map(({ job, workers }) => ({ ...job, share: fx(workers) }));
  }

  /** Sends up to so many people to these tasks, the first task first. Says how many went. */
  send(workers: number, tasks: readonly Task[]): number {
    let sent = 0;
    for (const task of tasks) {
      const { job } = task;
      const here = Math.min(workers - sent, this.#left, task.most, this.#roomAt(job));
      if (here <= 0) continue;
      const key = keyOf(job);
      const row = this.#jobs.get(key);
      if (row) row.workers += here;
      else this.#jobs.set(key, { job, workers: here });
      this.#left -= here;
      task.most -= here;
      sent += here;
    }
    return sent;
  }

  /**
   * Sends people for the food that is still wanted, the first source first, and no more than a number
   * of them. Says how many went. What they will bring is taken off `want`.
   */
  feed(want: Want, workers: number, sources: readonly Source[]): number {
    let sent = 0;
    for (const { resource, each } of sources) {
      if (want.food <= 0 || each === 0) continue;
      const job = { kind: 'gather', resource: resource.id } as const;
      const here = this.send(workers - sent, [{ job, most: timesInto(want.food, each) }]);
      want.food = max(fx(0), sub(want.food, mul(each, fx(here))));
      sent += here;
    }
    return sent;
  }

  /** How many more people the land and the store have a use for. */
  #roomAt(job: Job): number {
    if (job.kind !== 'gather') return Infinity;
    const source = this.#look.sources.find(({ resource }) => resource.id === job.resource);
    if (!source || source.each === 0) return 0;
    const space = max(fx(0), sub(this.#look.room(job.resource), this.#look.held(job.resource)));
    const most = source.most === null ? space : min(source.most, space);
    return timesInto(most, source.each) - (this.#jobs.get(keyOf(job))?.workers ?? 0);
  }
}
