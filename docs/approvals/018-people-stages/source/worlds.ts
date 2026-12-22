import { CELLS, hasRiver, noise, spread } from '../../011-larger-world/source/land.ts';
import { CIVS, type Town, type World } from '../../011-larger-world/source/peoples.ts';
import { cellsOf, MAP, OURS } from './here.ts';
import { folkOf, type People, seatsOf } from './model.ts';

/** Turns a people of the examples into a world that the painter of mockup 0.2 can draw. */
export * from '../../011-larger-world/source/scene.ts';
const worlds: World[] = [];
const keys = new Map<string, number>();
/** How far a place claims, and how much a stage adds, as in mockup 0.2. */
const REACH = [1.3, 2.5, 3.9, 5.4];
const rough = { plains: 1, forest: 1.3, hills: 1.5, mountain: 3.2, water: 2, wetland: 1.3, desert: 1.25, tundra: 1.5 };

/** The number of this exact picture, as the painter knows it. */
export function keyOf(g: People): number {
  const seats = g.stage === 4 ? seatsOf(MAP, g) : [];
  const name = `${g.stage} ${g.places.map((p) => `${p.site}:${p.tier}:${p.regions}`).join()} ${seats.join()}`;
  const known = keys.get(name);
  if (known !== undefined) return known;
  const towns: Town[] = g.places.map((p) => ({
    place: OURS[p.site]!, tier: p.tier, capital: p.site === 0, people: folkOf(p), stage: g.stage, span: cellsOf(p.site, p.regions),
  }));
  const owner = new Int16Array(CELLS.length).fill(-1), province = new Int16Array(CELLS.length).fill(-1);
  if (g.stage > 0) {
    const more = [1, 1, 1, 1.25, 1.5][g.stage]!;
    const { far } = spread(towns.flatMap((t) => t.span.map((i): [number, number] => [i, 8 - REACH[t.tier]! * more])), (h) => (h.t === 'water' ? 1e6 : rough[h.t]), 8);
    for (const h of CELLS) if (h.t !== 'water' && far[h.i]! < 8) owner[h.i] = 0;
    for (let k = 0; k < 3; k++) for (const h of CELLS) if (h.t !== 'water' && owner[h.i]! < 0 && g.stage > 1 && h.nb.filter((n) => n >= 0 && owner[n] === 0).length >= 4) owner[h.i] = 0;
  }
  // A band holds only the regions its camps stand on.
  for (const t of towns) for (const i of t.span) owner[i] = 0;
  if (seats.length) {
    const from = seats.map((s) => [OURS[s]!.cell.i, 0] as [number, number]);
    const near = spread(from, (h) => (h.t === 'water' ? 1.5 : rough[h.t] * (hasRiver(h.i) ? 1.1 : 1)));
    for (const h of CELLS) if (owner[h.i] === 0) province[h.i] = seats[near.first[h.i]!]!;
  }
  const seen = spread(CELLS.filter((h) => owner[h.i] === 0).map((h) => [h.i, 0]), () => 1).far;
  const clear = [3, 5, 9, 16, 34][g.stage]!, fog = new Uint8Array(CELLS.length);
  for (const h of CELLS) fog[h.i] = seen[h.i]! > clear + 1.01 + (g.stage ? noise(h.c * 0.4, h.r * 0.4, 55) * 3 : 0) ? 2 : seen[h.i]! > clear + 0.01 ? 1 : 0;
  worlds.push({ towns, owner, province, contested: new Set(), fog, held: [], people: [], stageOf: CIVS.map((_, k) => (k ? 0 : g.stage)) });
  // Number 0 is the painter's own first camp, so these start at 1.
  keys.set(name, worlds.length);
  return worlds.length;
}
export const worldFor = (key: number): World => worlds[key - 1]!;
