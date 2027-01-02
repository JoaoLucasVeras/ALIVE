import type { GameData, Technology } from '@alive/data';
import type { Civilisation } from './civilisation.ts';
import { fx } from './fx.ts';
import type { Store } from './store.ts';
import { amountOf, takeOut } from './store.ts';

type Tree = Pick<GameData, 'eras' | 'technologies' | 'defaults'>;

/**
 * Whether a people can learn something next. It knows what comes before it, and enough of the last era
 * when this opens a new one. A technology whose effect is not built yet is not offered to anybody.
 */
export function canLearn(
  known: readonly string[],
  { id, requires, offered, signature, era, needsRegion }: Technology,
  data: Tree,
): boolean {
  // No people can reach another continent yet. That comes with the ships of a later step.
  if (!offered || needsRegion || known.includes(id)) return false;
  if (!requires.every((other) => known.includes(other))) return false;
  return !signature || isReady(known, era, data);
}

/** Whether a people knows enough of the era before this one. */
function isReady(
  known: readonly string[],
  era: string,
  { eras, technologies, defaults }: Tree,
): boolean {
  const before = eras[eras.findIndex(({ id }) => id === era) - 1]?.id;
  const count = technologies.filter((row) => row.era === before && known.includes(row.id)).length;
  return count >= defaults.research.signatureAfterTechnologies;
}

export const canPayFor = ({ needs }: Technology, store: Store): boolean =>
  needs.every(({ good, qty }) => amountOf(store, good) >= qty);

/** Takes the goods people try things out with, and begins. They are used up, as in a workshop. */
export function beginLearning(people: Civilisation, technology: Technology, store: Store): void {
  if (!canPayFor(technology, store)) throw new RangeError(`Too little for ${technology.id}`);
  for (const { good, qty } of technology.needs) takeOut(store, good, qty);
  people.research = { technology: technology.id, done: people.research.done, next: null };
}

/** Adds something to what a people knows. What it was learning ends. */
export function learn(people: Civilisation, technology: string): void {
  people.technologies = [...new Set([...people.technologies, technology])].sort();
  people.research = { technology: null, done: fx(0), next: null };
}
