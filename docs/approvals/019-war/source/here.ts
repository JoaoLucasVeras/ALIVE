import { CELLS } from '../../011-larger-world/source/land.ts';
import { worldAt } from '../../011-larger-world/source/peoples.ts';
import { declare, type Goal, type Push, type Setup, type War, type World } from './model.ts';

/** Two peoples of mockup 0.2, Ashvale (0) and Korran (1), just before a war. */
export const LAND: World = { land: CELLS };
export const NAMES = ['Ashvale', 'Korran'] as const;
export const SAMPLES = { equal: 2, stronger: 3 } as const;
export type Sample = keyof typeof SAMPLES;
export const worldOf = (sample: Sample) => worldAt(SAMPLES[sample]);

export interface Choice { sample: Sample; attacker: 0 | 1; goal: Goal; aim?: number; cause: boolean; push?: Push; seed?: number; warChief?: Setup['warChief']; tools?: Setup['tools'] }
/** The place an attacker would go for: the nearest town, then village, then camp of the other side. */
export function placesOf(sample: Sample, civ: number) { return worldOf(sample).towns.filter((t) => t.place.civ === civ).sort((a, b) => b.tier - a.tier || a.place.id - b.place.id); }
export function begin(c: Choice): War {
  const { owner, contested, towns } = worldOf(c.sample), defender = 1 - c.attacker;
  return declare(LAND, {
    owner, contested, attacker: c.attacker, defender, goal: c.goal, cause: c.cause, push: c.push, seed: c.seed, warChief: c.warChief, tools: c.tools,
    aim: c.aim ?? placesOf(c.sample, defender)[0]!.place.id,
    places: towns.filter((t) => t.place.civ < 2).map((t) => ({ id: t.place.id, civ: t.place.civ, tier: t.tier, folk: t.people * 1000, span: t.span })),
  });
}
