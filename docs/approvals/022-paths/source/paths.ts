/**
 * Paths for nations, as proposed in docs/PATHS_DESIGN.md. The content is all in docs/design/paths.json: this file only
 * knows the rules, so new rows work without changing it. Whole numbers only.
 */
import json from '../../../design/paths.json' with { type: 'json' };
import type { GameData } from '../../../../game/packages/data/src/types.ts';

export interface Way { id: string; name: string; era: string; kind: string; requires: string; needs: string; land: string; effectType: string; effect: string; amount: number; see: string }
export interface Paths {
  rules: { kinOffPercent: number; kinOffAtMostPercent: number; changeAfterYears: number; changeCostTimes: number; landStrengthPercent: number };
  kinds: { id: string; name: string; says: string }[];
  crossroads: { era: string; asks: string }[];
  ways: Way[];
  resources: { id: string; name: string; found: string }[];
}
export const PATHS: Paths = json;
/** The way a people follows at each crossroad, by era. */
export type Choice = Readonly<Record<string, string>>;

const order = (paths: Paths, era: string): number => paths.crossroads.findIndex((c) => c.era === era);
const find = (paths: Paths, id: string): Way => paths.ways.find((w) => w.id === id)!;
/** Earlier crossroads where the people follows a way of the same kind. */
export const kin = (paths: Paths, choice: Choice, id: string): Way[] => {
  const way = find(paths, id);
  return paths.crossroads.slice(0, order(paths, way.era)).flatMap((c) => (choice[c.era] ? [find(paths, choice[c.era]!)] : [])).filter((w) => w.kind === way.kind);
};
/** Research a way costs now. `base` is the research cost of its era. */
export function cost(paths: Paths, choice: Choice, id: string, base: number): number {
  const { kinOffPercent, kinOffAtMostPercent, changeCostTimes } = paths.rules, way = find(paths, id), now = choice[way.era];
  const off = Math.min(kinOffAtMostPercent, kinOffPercent * kin(paths, choice, id).length);
  return Math.floor((base * (100 - off)) / 100) * (now !== undefined && now !== id ? changeCostTimes : 1);
}
/** One way at each crossroad. Taking another one ends the first. */
export const take = (paths: Paths, choice: Choice, id: string): Choice => ({ ...choice, [find(paths, id).era]: id });
export const mayTake = (paths: Paths, choice: Choice, id: string, yearsSince: number): boolean => {
  const now = choice[find(paths, id).era];
  return now === undefined || (now !== id && yearsSince >= paths.rules.changeAfterYears);
};
export const strength = (paths: Paths, id: string, land: ReadonlySet<string>): number => {
  const way = find(paths, id);
  return land.has(way.land) ? Math.floor((way.amount * paths.rules.landStrengthPercent) / 100) : way.amount;
};

/** Everything wrong with the rows, in words. Empty when they fit the design data. */
export function problems(paths: Paths, data: GameData): string[] {
  const out: string[] = [], eras = data.eras.map((e) => e.id), technology = new Map(data.technologies.map((t) => [t.id, t]));
  const lands = new Set([...paths.resources, ...data.resources].map((r) => r.id)), goods = new Set([...data.resources, ...data.goods].map((g) => g.id));
  const twice = (what: string, ids: string[]) => ids.forEach((id, i) => { if (ids.indexOf(id) !== i) out.push(`${what} ${id} is there twice`); });
  twice('way', paths.ways.map((w) => w.id)); // They are in the design data too since report 027, and tech_tree.py checks that both agree.
  twice('resource', paths.resources.map((r) => r.id)); twice('crossroad', paths.crossroads.map((c) => c.era));
  if (paths.crossroads.some((c, i) => i > 0 && eras.indexOf(c.era) <= eras.indexOf(paths.crossroads[i - 1]!.era))) out.push('crossroads are not in the order of the eras');
  for (const { era } of paths.crossroads) {
    const ways = paths.ways.filter((w) => w.era === era);
    if (!eras.includes(era)) out.push(`${era} is not an era`);
    if (ways.length < 2) out.push(`the ${era} crossroad needs at least two ways`);
    if (new Set(ways.map((w) => w.kind)).size < ways.length) out.push(`the ${era} crossroad has two ways of one kind`);
  }
  for (const w of paths.ways) {
    const needs = technology.get(w.requires);
    if (technology.has(w.id)) out.push(`${w.id} is a technology already`);
    if (order(paths, w.era) < 0) out.push(`${w.id} has no crossroad`);
    if (!needs) out.push(`${w.id} requires unknown ${w.requires}`);
    else if (needs.era !== w.era) out.push(`${w.id} requires a technology of another era`);
    if (!goods.has(w.needs)) out.push(`${w.id} needs unknown ${w.needs}`);
    if (!lands.has(w.land)) out.push(`${w.id} is helped by unknown ${w.land}`);
    if (!paths.kinds.some((k) => k.id === w.kind)) out.push(`${w.id} has unknown kind ${w.kind}`);
    if (!data.effectTypes.some((e) => e.id === w.effectType)) out.push(`${w.id} has unknown effect ${w.effectType}`);
    if (!w.effect.includes('{n}') || !Number.isSafeInteger(w.amount) || w.amount <= 0) out.push(`${w.id} has no amount`);
  }
  for (const r of paths.resources) if (!paths.ways.some((w) => w.land === r.id)) out.push(`${r.id} helps no way`);
  return out;
}
