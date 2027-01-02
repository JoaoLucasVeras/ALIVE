import type { GameData, Technology } from '@alive/data';
import { canLearn } from '../research.ts';
import type { Fx } from '../fx.ts';
import { add, div, fx, max, mul, sub } from '../fx.ts';
import type { Look } from './look.ts';
import { Supplies } from './supplies.ts';

/**
 * What people want to learn next: what helps them where they live, and then what they can begin with the
 * least work. Undefined when there is nothing they can learn, or nowhere to get what it needs.
 */
export function nextToLearn(here: Look, data: GameData): string | null {
  const { research, known } = here;
  if (!research) return null;
  const supplies = new Supplies(here, data);
  // What they are learning now counts as known, as it will be by then.
  const then = [...known, ...(research.technology ? [research.technology] : [])];
  const open = data.technologies.filter(
    (row) =>
      canLearn(then, row, data) &&
      row.needs.every(({ good, qty }) => here.held(good) >= qty || supplies.canGet(good)),
  );
  // Nobody changes their mind while they fetch what it needs.
  if (open.some(({ id }) => id === research.next)) return research.next;
  const ranked = open
    .map((row) => ({ id: row.id, helps: helpsHere(row, here), work: workFor(row, here, data) }))
    .sort((a, b) => Number(b.helps) - Number(a.helps) || a.work - b.work || (a.id < b.id ? -1 : 1));
  return ranked[0]?.id ?? null;
}

/** Nets are of no use without fish. What does not ask for anything nearby always helps. */
function helpsHere({ effects }: Technology, { lying, home, seesCold }: Look): boolean {
  // Warm clothes are for those who could settle the cold land they have seen. A camp sends nobody.
  if (effects.some((effect) => effect.type === 'land' && effect.temperatures.length > 0)) {
    return home.tier !== 'camp' && seesCold;
  }
  const near = (resources: readonly string[]): boolean => resources.some((id) => lying.has(id));
  return effects.some((effect) => {
    if (effect.type === 'yield') return near(effect.resources);
    if (effect.type === 'land') return effect.resources.length === 0 || near(effect.resources);
    return true;
  });
}

/** About how many days of one person's work it takes to get what is missing. */
function workFor({ needs }: Technology, { held, sources }: Look, data: GameData): Fx {
  return needs.reduce((sum, { good, qty }) => {
    const missing = max(fx(0), sub(qty, held(good)));
    const each = sources.find(({ resource }) => resource.id === good)?.each ?? fx(0);
    if (each > 0) return add(sum, div(missing, each));
    // Something made takes the time of its batches. That of its materials is left out.
    return add(sum, mul(missing, data.eras[0]?.batchDays ?? fx(1)));
  }, fx(0));
}
