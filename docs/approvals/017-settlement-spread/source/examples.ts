import { at, CELLS, hasRiver, steps } from '../../011-larger-world/source/land.ts';
import { choices, growth, isCrowded, type Land, type Place, refusal, settle, type State, stateOf } from './model.ts';

/** Four spots on the map of mockup 0.2. Names, neighbours, fields and borders are samples. */
export interface Example {
  id: string;
  title: string;
  name: string;
  about: string;
  centre: number;
  /** Fields, and forest where people cut wood. */
  worked: number[];
  own: { name: string; span: number[]; people: number; tier: 0 | 1 | 2 | 3 }[];
  rival: { name: string; span: number[]; people: number; tier: 0 | 1 | 2 | 3 }[];
}
const id = (c: number, r: number): number => at(c, r).i;
const ids = (...list: [number, number][]): number[] => list.map(([c, r]) => id(c, r));

export const EXAMPLES: Example[] = [
  {
    id: 'valley', title: 'Open valley', name: 'Ashvale',
    about: 'Room on every side, a river, and fields to the south.',
    centre: id(5, 6), worked: ids([5, 7], [4, 7], [6, 5]),
    own: [{ name: 'Oakridge', span: ids([2, 3]), people: 62, tier: 1 }], rival: [],
  },
  {
    id: 'cliffs', title: 'Between cliffs', name: 'Cliffside',
    about: 'A strip of hills between the sea and the mountains.',
    centre: id(9, -2), worked: [], own: [], rival: [],
  },
  {
    id: 'border', title: 'Beside a rival', name: 'Riverbend',
    about: 'Korran holds the east, and some land is claimed by both.',
    centre: id(9, 7), worked: ids([8, 7]),
    own: [], rival: [{ name: 'Korr Hold', span: ids([12, 6], [12, 7], [13, 6]), people: 240, tier: 2 }],
  },
];

export interface Sim {
  example: Example;
  place: Place;
  /** Thousandths of a person not yet counted. */
  part: number;
  day: number;
  /** Days without food so far. */
  hungry: number;
  /** Striped regions that have become ours. */
  won: number[];
  /** The striped region we are trying to win, and the days until the demo gives it to us. */
  contest?: { id: number; left: number };
}
/**
 * Ways to win striped land. The days are for this demo only: in the game, land tips by influence, and
 * it can also go to the rival.
 */
export const WAYS = { claim: 15, influence: 30 } as const;
export const contestFor = (sim: Sim, id: number, way: keyof typeof WAYS): Sim =>
  ({ ...sim, contest: { id, left: WAYS[way] }, place: { ...sim.place, order: id } });
export const start = (example: Example): Sim => ({
  example, day: 0, part: 0, hungry: 0, won: [],
  place: { span: [example.centre], people: 10, tier: 0, building: 0 },
});

const cell = (i: number) => CELLS[i]!;
/** Land a place claims: its own region, then one ring around all its regions, then two. */
const RINGS = [0, 1, 2, 2];
export function landOf({ example, place, won = [] }: Pick<Sim, 'example' | 'place'> & { won?: number[] }): Land {
  const others = [...example.own, ...example.rival].flatMap((o) => o.span);
  const near = (from: number[], i: number): number => Math.min(99, ...from.map((o) => steps(cell(o), cell(i))));
  return {
    region: (i) => {
      const h = CELLS[i];
      return h && { id: i, terrain: h.t, next: h.nb, fresh: hasRiver(i) || h.coast };
    },
    steps: (a, b) => steps(cell(a), cell(b)),
    taken: (i) => others.includes(i),
    worked: (i) => example.worked.includes(i),
    holder: (i) => {
      if (won.includes(i)) return 'ours';
      const ours = near(place.span, i) <= (RINGS[place.tier] ?? 0) || example.own.some((o) => near(o.span, i) <= 1);
      const theirs = near(example.rival.flatMap((o) => o.span), i) <= 2;
      return ours && theirs ? 'contested' : ours ? 'ours' : theirs ? 'theirs' : 'free';
    },
  };
}

/** One game day: people are born or leave, then the place settles. */
export function nextDay(sim: Sim, famine = false): Sim {
  const hungry = famine ? sim.hungry + 1 : 0;
  const land = landOf(sim);
  // After 5 hungry days, 1 in 100 leaves or dies each day. Growth stops at once.
  const change = !famine ? growth(land, sim.place) : hungry > 5 ? -sim.place.people * 10 : 0;
  const total = sim.place.people * 1000 + sim.part + change;
  const people = Math.floor(total / 1000);
  const left = (sim.contest?.left ?? 0) - 1;
  const won = sim.contest && left <= 0 ? [...sim.won, sim.contest.id] : sim.won;
  const contest = sim.contest && left > 0 ? { ...sim.contest, left } : undefined;
  return { ...sim, won, contest, day: sim.day + 1, hungry, part: total - people * 1000, place: settle(land, { ...sim.place, people }) };
}

export const outlook = (sim: Sim): { state: State; crowded: boolean; next: ReturnType<typeof choices> } => {
  const land = landOf(sim);
  const state = stateOf(land, sim.place);
  return { state, crowded: isCrowded(state), next: choices(land, sim.place) };
};
export const refusalAt = (sim: Sim, i: number) => refusal(landOf(sim), sim.place, i);
