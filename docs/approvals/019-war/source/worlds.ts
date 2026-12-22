import { CELLS } from '../../011-larger-world/source/land.ts';
import type { Town, World } from '../../011-larger-world/source/peoples.ts';
import { type Sample, worldOf } from './here.ts';
import { folkOf, type War } from './model.ts';

/** Turns a moment of a war into a world that the painter of mockup 0.2 can draw. */
export * from '../../011-larger-world/source/scene.ts';
const worlds: World[] = [];
const keys = new Map<string, number>();

/** The number of this exact picture, as the painter knows it. At war, contested land is drawn with the war itself. */
export function keyOf(sample: Sample, w: War, atWar: boolean): number {
  const name = `${sample} ${atWar} ${w.places.map((p) => `${p.id}:${p.civ}`).join()} ${w.contested.join()} ${w.owner.map((o, i) => (o !== w.before[i] ? `${i}:${o}` : '')).filter(Boolean).join()}`;
  const known = keys.get(name);
  if (known !== undefined) return known;
  const was = worldOf(sample);
  const seat = [0, 1].map((civ) => w.places.filter((p) => p.civ === civ).sort((a, b) => Number(b.from === civ) - Number(a.from === civ) || Number(b.id === civ) - Number(a.id === civ) || b.folk - a.folk || a.id - b.id)[0]?.id);
  const towns = was.towns.map((t): Town => {
    const p = w.places.find((q) => q.id === t.place.id);
    if (!p) return t;
    // A road stays only while both ends belong to one people.
    const from = t.place.link?.[0], other = w.places.find((q) => from !== undefined && q.span.includes(from));
    return { ...t, people: folkOf(p), stage: was.stageOf[p.civ]!, capital: seat[p.civ] === p.id, place: { ...t.place, civ: p.civ, link: other?.civ === p.civ ? t.place.link : undefined } };
  }).sort((a, b) => Number(b.capital) - Number(a.capital));
  const held = was.held.map((n, k) => (k < 2 ? w.owner.filter((o) => o === k).length : n));
  // Whatever could be seen before the war can still be seen.
  // A people that is gone has no name, border or stage any more.
  const stageOf = was.stageOf.map((n, k) => (k > 1 || w.places.some((p) => p.civ === k) ? n : 0));
  worlds.push({ ...was, stageOf, towns, owner: Int16Array.from(w.owner), contested: new Set(atWar ? [] : w.contested), fog: was.fog.map((f, i) => (CELLS[i]!.nb.some((n) => n >= 0 && w.owner[n] === 0) || w.owner[i] === 0 || w.owner[i] === 1 ? 0 : f)), held });
  keys.set(name, worlds.length);
  return worlds.length;
}
export const worldFor = (key: number): World => worlds[key - 1]!;
