import type { Workers } from '@alive/sim';
import { shareWorkers } from '@alive/sim';
import { fx } from '@alive/data/fx';
import type { MapHome } from './sample-map.ts';

/** Up to this many people everybody is drawn. Above it one more for every five. */
const EVERYBODY = 30;
const ONE_OF = 5;
const MOST = 60;

/** How many people are drawn of a place, as Lucas decided on 2026-12-31. */
export const drawnOf = (people: number): number =>
  people <= EVERYBODY
    ? people
    : Math.min(MOST, EVERYBODY + Math.round((people - EVERYBODY) / ONE_OF));

/** Those of a place who are not on the way somewhere. */
export const atHome = ({ people, away = 0 }: Pick<MapHome, 'people' | 'away'>): number =>
  Math.max(0, people - away);

/** A job by one word: the resource, the recipe, or the kind of work. */
export const keyOf = (job: Workers): string =>
  job.kind === 'gather' ? job.resource : job.kind === 'craft' ? job.recipe : job.kind;
/** Children, old people and whoever has no job. */
export const REST = 'rest';

export interface Count {
  key: string;
  real: number;
  drawn: number;
}

/** What the drawn people do: the same mix of jobs as the real ones, and no job is left out. */
export function countsOf(people: number, jobs: readonly Workers[]): Count[] {
  const working = jobs.reduce((sum, { workers }) => sum + workers, 0);
  const real = [
    ...jobs.map((job) => ({ key: keyOf(job), real: job.workers })),
    { key: REST, real: people - working },
  ].filter((each) => each.real > 0);
  const shared = shareWorkers(
    drawnOf(people),
    real.map((each) => ({ kind: 'gather', resource: each.key, share: fx(each.real) })),
  );
  const drawn = new Map(shared.map((job) => [keyOf(job), job.workers]));
  const counts = real.map((each) => ({ ...each, drawn: drawn.get(each.key) ?? 0 }));
  for (const each of counts) {
    if (each.drawn > 0) continue;
    const most = counts.reduce((a, b) => (b.drawn > a.drawn ? b : a));
    if (most.drawn < 2) break;
    most.drawn--;
    each.drawn = 1;
  }
  return counts;
}
