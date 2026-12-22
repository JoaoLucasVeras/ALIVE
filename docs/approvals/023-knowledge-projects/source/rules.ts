/**
 * Great projects, as proposed in docs/PROJECTS_DESIGN.md. The content is all in docs/design/projects.json; this file
 * only knows the rules. Whole numbers only, in thousandths, as in the game's design data.
 */
import json from '../../../design/projects.json' with { type: 'json' };
import type { GameData } from '../../../../game/packages/data/src/types.ts';

export interface Project { id: string; era: string; name: string; what: string; see: string; like: string; requires: string[]; goods: string[]; reward: { effectType: string; effect: string; amount: number } }
export interface Projects { rules: { times: number; days: number; place: string }; projects: Project[] }
export const PROJECTS: Projects = json;

export interface Part { id: string; need: number }
/** What a project takes in all: research first, then its goods. */
export function partsOf(list: Projects, id: string, data: GameData): Part[] {
  const p = list.projects.find((x) => x.id === id)!, era = data.eras.find((e) => e.id === p.era)!;
  return [{ id: 'research', need: era.researchCost * list.rules.times }, ...p.goods.map((g) => ({ id: g, need: era.neededGoodQty * list.rules.times }))];
}
/** The most of a part that can be used in one day: an even share of the shortest time. */
export const shareOf = (list: Projects, part: Part): number => Math.ceil(part.need / list.rules.days);

/** Work so far, by part. Losing the place, or stopping, drops all of it. */
export interface Work { days: number; done: Record<string, number> }
export const start = (): Work => ({ days: 0, done: {} });
export const isDone = (parts: Part[], w: Work): boolean => parts.every((p) => (w.done[p.id] ?? 0) >= p.need);
/** One day. Each part takes up to its share of what there is. A share that is missed is not made up for later. */
export function nextDay(list: Projects, parts: Part[], w: Work, have: Readonly<Record<string, number>>): { work: Work; used: Record<string, number> } {
  if (isDone(parts, w)) return { work: w, used: {} };
  const done = { ...w.done }, used: Record<string, number> = {};
  for (const p of parts) {
    const was = done[p.id] ?? 0, take = Math.min(shareOf(list, p), p.need - was, Math.max(0, have[p.id] ?? 0));
    done[p.id] = was + take; used[p.id] = take;
  }
  return { work: { days: w.days + 1, done }, used };
}
/** Days still to go if nothing runs out from now on. */
export const daysLeft = (list: Projects, parts: Part[], w: Work): number => Math.max(...parts.map((p) => Math.ceil((p.need - (w.done[p.id] ?? 0)) / shareOf(list, p))));

/** Great projects that stand finished, by the place that holds them. A place can hold several. */
export type Standing = Readonly<Record<number, readonly string[]>>;
/** The projects whose reward a people has now: those in its places. The same one twice counts once. */
export const rewardsOf = (list: Projects, standing: Standing, places: readonly number[]): string[] => list.projects.map((p) => p.id).filter((id) => places.some((at) => standing[at]?.includes(id)));
export interface Builder { known: ReadonlySet<string>; working?: string; places: readonly number[] }
/** What a people may begin: it knows how, works on no other, and has none of its own yet. */
export const mayBegin = (list: Projects, standing: Standing, b: Builder): string[] =>
  b.working !== undefined ? [] : list.projects.filter((p) => p.requires.every((r) => b.known.has(r)) && !rewardsOf(list, standing, b.places).includes(p.id)).map((p) => p.id);

/** Everything wrong with the rows, in words. Empty when they fit the design data. */
export function problems(list: Projects, data: GameData): string[] {
  const out: string[] = [], technology = new Map(data.technologies.map((t) => [t.id, t])), order = new Map(data.eras.map((e) => [e.id, e.order]));
  const goods = new Set(data.goods.map((g) => g.id)), knowledge = new Set(data.knowledgeGoods.map((g) => g.id));
  const closure = (ids: string[]): Set<string> => { const known = new Set<string>(), todo = [...ids]; while (todo.length) { const x = todo.pop()!; if (!known.has(x)) { known.add(x); todo.push(...(technology.get(x)?.requires ?? [])); } } return known; };
  list.projects.forEach((p, i) => {
    if (list.projects.findIndex((x) => x.id === p.id) !== i) out.push(`${p.id} is there twice`);
    if (list.projects.findIndex((x) => x.era === p.era) !== i) out.push(`${p.era} has two projects`);
    if (!order.has(p.era)) { out.push(`${p.id}: ${p.era} is not an era`); return; }
    for (const r of p.requires) if (!technology.has(r)) out.push(`${p.id}: ${r} is not a technology`); else if (order.get(technology.get(r)!.era)! > order.get(p.era)!) out.push(`${p.id}: ${r} is from a later era`);
    const known = closure(p.requires);
    if (p.goods.length !== 3 || new Set(p.goods).size !== 3) out.push(`${p.id} needs three different goods`);
    for (const g of p.goods) {
      const recipe = data.recipes.find((r) => r.makes === g);
      if (!goods.has(g) || !recipe) { out.push(`${p.id}: ${g} is not a made good`); continue; }
      if (!known.has(recipe.technology)) out.push(`${p.id}: ${g} cannot be made with what it requires`);
      if (technology.get(recipe.technology)!.era !== p.era) out.push(`${p.id}: ${g} is not from its era`);
    }
    if (!data.effectTypes.some((e) => e.id === p.reward.effectType) || !(p.reward.amount > 0) || !p.reward.effect.includes(`${p.reward.amount}%`)) out.push(`${p.id}: its reward does not fit`);
    if (p.goods.filter((g) => knowledge.has(g)).length !== 1) out.push(`${p.id} needs exactly one knowledge good`);
  });
  return out;
}

/** Days of work behind one unit of a good, down to the raw materials, in thousandths. No tools, guilds or mills. */
export function workIn(data: GameData, id: string): number {
  const raw = data.resources.find((r) => r.id === id);
  if (raw) return Math.round(1e6 / raw.perWorkerPerDay);
  const recipe = data.recipes.find((r) => r.makes === id)!, era = data.eras.find((e) => e.id === data.buildings.find((b) => b.id === recipe.building)!.era)!;
  const inputs = recipe.ways[0]!.inputs.filter((i) => !i.wears).reduce((n, i) => n + (Math.min(...i.goods.map((g) => workIn(data, g))) * i.qty) / 1000, 0);
  // The time of a batch in the Industrial and Modern eras is not decided yet (checklist item 105): counted as the Renaissance's one day.
  return Math.round(((inputs + (era.batchDays ?? 1000)) * 1000) / recipe.qty);
}
