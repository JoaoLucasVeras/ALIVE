/**
 * Winning, as proposed in docs/WINNING_DESIGN.md. Whole numbers only, no chance, and ties go to the
 * larger people and then the lower number, so the same world always has the same winner.
 */
export type Way = 'prosperity' | 'knowledge' | 'influence' | 'conquest';
export const WAYS: readonly Way[] = ['prosperity', 'knowledge', 'influence', 'conquest'];
/** Era numbers follow the design data: Stone 0, Bronze 1, Iron 2, Medieval 3. LAST is the game's last era, whichever that is. */
export const LAST = 9;
export const RULES = {
  /** The last year: days a goal is held, a project takes at least, and a candidate is known before the vote. */
  year: 60,
  /** Days a people may fall short in its last year before the year starts again. */
  grace: 5,
  /** Days between two councils. The first meets one year after a people reaches the Iron era. */
  council: 300,
  councilEra: 2,
  /** A project costs this many times the base research of its era. */
  project: 3,
  /** Trust from which a people votes for an ally. */
  ally: 70,
  /** You hear how far a people you know has come at this share of a goal, in hundredths. */
  near: 75,
} as const;
/** What each length sets, and the steps a goal can be changed by. */
export const LENGTHS = {
  short: { people: 600, era: 2, votes: 50 },
  medium: { people: 1500, era: 3, votes: 60 },
  long: { people: 4000, era: LAST, votes: 66 },
} as const;
export type Length = keyof typeof LENGTHS;
export const STEPS = {
  people: [300, 600, 1000, 1500, 2000, 3000, 4000, 6000, 8000, 10000],
  era: [1, 2, 3, LAST],
  votes: [50, 55, 60, 66, 75],
} as const;
export const SIZES = { small: [800, 2], medium: [1800, 4], large: [3250, 6], huge: [8000, 15] } as const;

export interface Goals { on: Record<Way, boolean>; people: number; era: number; votes: number; rivalsWin: boolean }
export const goalsOf = (length: Length): Goals =>
  ({ on: { prosperity: true, knowledge: true, influence: true, conquest: true }, ...LENGTHS[length], rivalsWin: true });
export const lengthOf = (g: Goals): Length | undefined =>
  (Object.keys(LENGTHS) as Length[]).find((k) => LENGTHS[k].people === g.people && LENGTHS[k].era === g.era && LENGTHS[k].votes === g.votes);
/** Turns a way on or off. The last one that is on stays on. */
export function turn(g: Goals, way: Way): Goals {
  const on = { ...g.on, [way]: !g.on[way] };
  return WAYS.some((w) => on[w]) ? { ...g, on } : g;
}
export function step(g: Goals, key: keyof typeof STEPS, by: 1 | -1): Goals {
  const list: readonly number[] = STEPS[key], next = list[list.indexOf(g[key]) + by];
  return next === undefined ? g : { ...g, [key]: next };
}

/** One people, as the rest of the game reports it today. */
export interface People {
  id: number;
  player: boolean;
  people: number;
  /** Every place eats from all three food groups. */
  fed: boolean;
  era: number;
  /** The people it is loyal to. */
  lord?: number;
  /** Trust towards others, by their number. */
  trust: Record<number, number>;
  /** The great project, if it is being built, and the research it gets today. */
  project?: { era: number; research: number };
  /** It asks for the council's vote, or a player's own answer when asked for one: a people, or nobody. */
  stands?: boolean;
  vote?: number | null;
}
export interface Race {
  day: number;
  /** Days of the last year, and days it fell short, by people. */
  prosperity: Record<number, { days: number; short: number }>;
  project: Record<number, { days: number; research: number }>;
  /** The day each candidate made itself known. */
  asked: Record<number, number>;
  conquest: Record<number, number>;
  nextCouncil?: number;
  winner?: { id: number; way: Way; day: number };
}
export const begin = (): Race => ({ day: 0, prosperity: {}, project: {}, asked: {}, conquest: {} });

/** Who may win: free, and a player unless rivals can win too. */
export const mayWin = (g: Goals, p: People): boolean => p.lord === undefined && (p.player || g.rivalsWin);
/** Votes each candidate gets. A vote weighs as much as the people who give it, and abstaining counts in the whole. */
export function votesFor(peoples: People[], candidates: number[]): Record<number, number> {
  const out: Record<number, number> = Object.fromEntries(candidates.map((c) => [c, 0]));
  const isIn = (id: number | null | undefined): id is number => id !== null && id !== undefined && candidates.includes(id);
  for (const p of peoples) {
    let pick: number | null | undefined;
    if (isIn(p.id)) pick = p.id;
    else if (p.lord !== undefined) pick = p.lord;
    else if (p.player) pick = p.vote;
    else pick = candidates.filter((c) => (p.trust[c] ?? 0) >= RULES.ally).sort((a, b) => p.trust[b]! - p.trust[a]! || a - b)[0];
    if (isIn(pick)) out[pick]! += p.people;
  }
  return out;
}
export const conquers = (peoples: People[], id: number): boolean => peoples.every((p) => p.id === id || p.lord === id);

/** One game day of the race. The peoples left in the world are given in order of their number. */
export function nextDay(g: Goals, race: Race, peoples: People[], base: (era: number) => number): Race {
  if (race.winner) return { ...race, day: race.day + 1 };
  const day = race.day + 1, may = peoples.filter((p) => mayWin(g, p));
  const next: Race = { day, prosperity: {}, project: {}, asked: {}, conquest: {}, ...(race.nextCouncil === undefined ? {} : { nextCouncil: race.nextCouncil }) };
  const won: { id: number; way: Way }[] = [];
  for (const p of may) {
    if (g.on.prosperity) {
      const was = race.prosperity[p.id], ok = p.people >= g.people && p.fed;
      const now = ok ? { days: (was?.days ?? 0) + 1, short: 0 } : was && was.short < RULES.grace ? { days: was.days, short: was.short + 1 } : undefined;
      if (now) next.prosperity[p.id] = now;
      if (now && ok && now.days >= RULES.year) won.push({ id: p.id, way: 'prosperity' });
    }
    if (g.on.knowledge && p.project?.era === g.era) {
      const was = race.project[p.id] ?? { days: 0, research: 0 }, now = { days: was.days + 1, research: was.research + p.project.research };
      next.project[p.id] = now;
      if (now.days >= RULES.year && now.research >= RULES.project * base(g.era)) won.push({ id: p.id, way: 'knowledge' });
    }
    if (g.on.influence && p.stands) next.asked[p.id] = race.asked[p.id] ?? day;
    if (g.on.conquest && conquers(peoples, p.id)) {
      const days = (race.conquest[p.id] ?? 0) + 1;
      next.conquest[p.id] = days;
      if (peoples.length === 1 || days >= RULES.year) won.push({ id: p.id, way: 'conquest' });
    }
  }
  if (g.on.influence) {
    if (next.nextCouncil === undefined && peoples.some((p) => p.era >= RULES.councilEra)) next.nextCouncil = day + RULES.year;
    if (next.nextCouncil === day) {
      const candidates = may.filter((p) => day - (next.asked[p.id] ?? day) >= RULES.year).map((p) => p.id);
      const votes = votesFor(peoples, candidates), all = peoples.reduce((n, p) => n + p.people, 0);
      for (const c of candidates) if (votes[c]! * 100 >= all * g.votes) won.push({ id: c, way: 'influence' });
      next.nextCouncil = day + RULES.council;
    }
  }
  if (won.length) {
    const size = (id: number): number => peoples.find((p) => p.id === id)!.people;
    won.sort((a, b) => size(b.id) - size(a.id) || a.id - b.id);
    next.winner = { ...won[0]!, day };
  }
  return next;
}
