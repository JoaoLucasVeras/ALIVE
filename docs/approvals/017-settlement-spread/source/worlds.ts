import { CELLS, idAt, R, WIDE } from '../../011-larger-world/source/land.ts';
import { CIVS, type Town, type World } from '../../011-larger-world/source/peoples.ts';
import { sceneAt as makeScene, type Scene } from '../../011-larger-world/source/scene.ts';
import { landOf, type Sim } from './examples.ts';

/** Turns a place of the examples into a world that the painter of mockup 0.2 can draw. */
export * from '../../011-larger-world/source/scene.ts';
const worlds: World[] = [];
const keys = new Map<string, number>();

/** The number of this exact place, as the painter knows it. The same place always gets the same one. */
export function keyOf(sim: Sim): number {
  const { example, place } = sim;
  const name = `${example.id} ${place.tier} ${place.span.join()} ${sim.won.join()}`;
  const known = keys.get(name);
  if (known !== undefined) return known;
  const land = landOf(sim);
  const town = (n: number, civ: number, o: { name: string; span: number[]; people: number; tier: Town['tier'] }, capital: boolean): Town => ({
    place: { id: n, civ, rank: capital ? 0 : 1, name: o.name, cell: CELLS[o.span[0]!]!, grow: o.span },
    tier: o.tier, capital, people: o.people, stage: o.tier, span: o.span,
  });
  const towns = [
    town(0, 0, { name: example.name, span: place.span, people: place.people, tier: place.tier }, true),
    ...example.own.map((o, k) => town(10 + k, 0, o, false)),
    ...example.rival.map((o, k) => town(20 + k, 1, o, true)),
  ];
  const owner = new Int16Array(CELLS.length).fill(-1);
  const contested = new Set<number>();
  for (const h of CELLS) {
    if (h.t === 'water') continue;
    const holder = land.holder(h.i);
    if (holder === 'free') continue;
    owner[h.i] = holder === 'theirs' ? 1 : 0;
    if (holder === 'contested') contested.add(h.i);
  }
  for (const t of towns) for (const i of t.span) { owner[i] = t.place.civ; contested.delete(i); }
  worlds.push({
    towns, owner, contested, province: new Int16Array(CELLS.length).fill(-1), fog: new Uint8Array(CELLS.length),
    held: [], people: [], stageOf: CIVS.map((_, k) => (k === 0 ? Math.max(1, place.tier) : k === 1 && example.rival.length ? 2 : 0)),
  });
  // Number 0 is the painter's own first camp, so these start at 1.
  keys.set(name, worlds.length);
  return worlds.length;
}
export const worldFor = (key: number): World => worlds[key - 1]!;

const cellOf = (x: number, y: number): number => {
  const r = Math.round(y / (1.5 * R));
  return idAt(Math.round(x / WIDE - 0.5 * (r & 1)), r);
};
const done = new Set<number>();
/** The same scene as the mockup, with fields only where the example has them. */
export function sceneAt(key: number): Scene {
  const scene = makeScene(key);
  if (!done.has(key)) {
    done.add(key);
    for (const plan of scene.plans) if (plan.town.place.id === 0) plan.fields = plan.fields.filter((f) => fields.has(cellOf(f.x, f.y)));
  }
  return scene;
}
const fields = new Set<number>();
export const setFields = (list: number[]): void => { fields.clear(); list.forEach((i) => fields.add(i)); };
