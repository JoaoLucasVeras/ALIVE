import type { Technology } from '@alive/data';
// The crossroads join the game's own design data with checklist item 123. Until then they are only to read.
import paths from '../../../../../docs/design/paths.json' with { type: 'json' };
import { DESIGN } from '../session/design-data.ts';

/** The size of one box. */
export const BOX = { width: 204, height: 46 };
const GAP = { across: 40, down: 9, lane: 32, edge: 34 };
/** Room for the names of the eras. */
const TOP = 92;
export const BRANCHES = ['land', 'craft', 'society'] as const;

export type Way = (typeof paths.ways)[number];
export interface Place {
  x: number;
  y: number;
}
/** One era, from its top to its crossroads. */
export interface Band {
  id: string;
  name: string;
  x: number;
  width: number;
  technologies: Technology[];
  /** The technology that opens it. The first era has none. */
  opener?: Technology;
  /** What its crossroads asks. */
  asks?: string;
  ways: Way[];
}

const ALL = DESIGN.technologies;
export const TECHNOLOGIES = new Map(ALL.map((row) => [row.id, row]));
export const KINDS = new Map(paths.kinds.map(({ id, name }) => [id, name]));
export const WAYS = new Map(paths.ways.map((way) => [way.id, way]));

export const requiredBy = (id: string): readonly string[] => TECHNOLOGIES.get(id)?.requires ?? [];
const LEADS_TO = new Map(
  ALL.map(({ id }) => [id, ALL.filter((row) => row.requires.includes(id)).map((row) => row.id)]),
);
export const leadsTo = (id: string): readonly string[] => LEADS_TO.get(id) ?? [];

/** How many technologies of its own era come before it, one after another. That is its column. */
const columnOf = (row: Technology): number =>
  Math.max(
    0,
    ...row.requires.flatMap((id) => {
      const before = TECHNOLOGIES.get(id);
      return before?.era === row.era ? [columnOf(before) + 1] : [];
    }),
  );
const COLUMNS = new Map(ALL.map((row) => [row.id, columnOf(row)]));
const columnsIn = (era: string): number =>
  1 + Math.max(...ALL.filter((row) => row.era === era).map(({ id }) => COLUMNS.get(id) ?? 0));
const inColumn = (era: string, branch: string, column: number): Technology[] =>
  ALL.filter((row) => row.era === era && row.branch === branch && COLUMNS.get(row.id) === column);

/** The top of each branch, and of the crossroads below them. */
const { lanes: LANES, end } = BRANCHES.reduce(
  ({ lanes, end }, branch) => {
    const most = Math.max(
      ...DESIGN.eras.flatMap(({ id }) =>
        Array.from({ length: columnsIn(id) }, (_, at) => inColumn(id, branch, at).length),
      ),
    );
    return {
      lanes: [...lanes, end],
      end: end + most * (BOX.height + GAP.down) - GAP.down + GAP.lane,
    };
  },
  { lanes: [] as number[], end: TOP },
);
export { LANES };
export const WAYS_TOP = end + 4;
export const HEIGHT = WAYS_TOP + BOX.height + 16;

/** Where each technology and each way stands. */
export const PLACES = new Map<string, Place>();
export const BANDS: readonly Band[] = makeBands();
export const WIDTH = BANDS.reduce((sum, { width }) => sum + width, 0);

function makeBands(): Band[] {
  let x = 0;
  return DESIGN.eras.map(({ id, name }) => {
    const technologies = ALL.filter(({ era }) => era === id);
    const ways = paths.ways.filter(({ era }) => era === id);
    const columns = columnsIn(id);
    const left = (column: number): number => x + GAP.edge + column * (BOX.width + GAP.across);
    for (let column = 0; column < columns; column++) {
      BRANCHES.forEach((branch, lane) => {
        const top = LANES[lane] ?? TOP;
        // Beside what they build on, so that the lines cross as little as possible.
        inColumn(id, branch, column)
          .map((row) => ({ row, beside: middleOf(row.requires, top) }))
          .sort((a, b) => a.beside - b.beside || (a.row.id < b.row.id ? -1 : 1))
          .forEach(({ row }, i) =>
            PLACES.set(row.id, { x: left(column), y: top + i * (BOX.height + GAP.down) }),
          );
      });
    }
    ways.forEach((way, i) => PLACES.set(way.id, { x: left(i), y: WAYS_TOP }));
    const opener = technologies.find(({ signature }) => signature);
    const asks = paths.crossroads.find(({ era }) => era === id)?.asks;
    const width =
      2 * GAP.edge + Math.max(columns, ways.length) * (BOX.width + GAP.across) - GAP.across;
    const band = {
      id,
      name,
      x,
      width,
      technologies,
      ways,
      ...(opener && { opener }),
      ...(asks && { asks }),
    };
    x += width;
    return band;
  });
}

function middleOf(ids: readonly string[], otherwise: number): number {
  const ys = ids.flatMap((id) => PLACES.get(id)?.y ?? []);
  return ys.length > 0 ? ys.reduce((a, b) => a + b, 0) / ys.length : otherwise;
}

/** Every line, from a technology to what builds on it. */
export const LINES: readonly { from: string; to: string; path: string }[] = ALL.flatMap(
  ({ id, requires }) => requires.map((from) => ({ from, to: id, path: pathBetween(from, id) })),
);

function pathBetween(from: string, to: string): string {
  const [a, b] = [PLACES.get(from), PLACES.get(to)];
  if (!a || !b) return '';
  const [x1, y1] = [a.x + BOX.width, a.y + BOX.height / 2];
  const [x2, y2] = [b.x - 3, b.y + BOX.height / 2];
  const bend = Math.max(22, (x2 - x1) * 0.45);
  return `M${x1} ${y1}C${x1 + bend} ${y1},${x2 - bend} ${y2},${x2} ${y2}`;
}

/** Everything one step after another from here, such as all that a technology builds on. */
export function chainFrom(id: string, next: (id: string) => readonly string[]): Set<string> {
  const found = new Set<string>();
  const open = [...next(id)];
  for (let one = open.pop(); one !== undefined; one = open.pop()) {
    if (found.has(one)) continue;
    found.add(one);
    open.push(...next(one));
  }
  return found;
}
