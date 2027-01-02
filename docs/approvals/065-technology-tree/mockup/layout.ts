// Where each technology stands: eras from left to right, kinds of work from top to bottom. From the design tool docs/design/tech_tree_graph.html.
import type { Technology } from '../../../../game/packages/data/src/index.ts';
import { DESIGN } from '../../../../game/apps/client/src/session/design-data.ts';
import paths from '../../../design/paths.json' with { type: 'json' };

export const NODE = { width: 204, height: 46 };
const GAP = { across: 40, down: 9, lane: 32, edge: 34 }, TOP = 92;
export const BRANCHES = ['land', 'craft', 'society'] as const;
export type Way = (typeof paths.ways)[number];
export interface Place { x: number; y: number }
export interface Band { id: string; name: string; x: number; width: number; technologies: Technology[]; opener?: Technology; asks?: string; ways: Way[] }

export const ALL: readonly Technology[] = DESIGN.technologies;
export const BY_ID = new Map(ALL.map((row) => [row.id, row]));
export const KIND = new Map(paths.kinds.map((kind) => [kind.id, kind]));
/** What can be learned after each one. */
export const AFTER = new Map(ALL.map(({ id }) => [id, ALL.filter(({ requires }) => requires.includes(id))]));

const steps = new Map<string, number>();
function depth(row: Technology): number {
  let found = steps.get(row.id);
  if (found === undefined) {
    const same = row.requires.map((id) => BY_ID.get(id)!).filter(({ era }) => era === row.era);
    found = same.length ? 1 + Math.max(...same.map(depth)) : 0;
    steps.set(row.id, found);
  }
  return found;
}
const column = (era: string, branch: string, at: number): Technology[] => ALL.filter((row) => row.era === era && row.branch === branch && depth(row) === at);
const columns = (era: string): number => 1 + Math.max(...ALL.filter((row) => row.era === era).map(depth));
const rows = BRANCHES.map((branch) => Math.max(...DESIGN.eras.flatMap(({ id }) => Array.from({ length: columns(id) }, (_, at) => column(id, branch, at).length))));
const high = (count: number): number => count * (NODE.height + GAP.down) - GAP.down;

export const LANES: number[] = [];
let down = TOP;
for (const count of rows) { LANES.push(down); down += high(count) + GAP.lane; }
/** The two ways of each era's crossroads, below everything else. */
export const WAYS_AT = down + 4;
export const HEIGHT = WAYS_AT + NODE.height + 16;

export const PLACES = new Map<string, Place>();
let across = 0;
export const BANDS: Band[] = DESIGN.eras.map(({ id, name }) => {
  const technologies = ALL.filter(({ era }) => era === id), x = across, count = columns(id);
  for (let at = 0; at < count; at++) BRANCHES.forEach((branch, lane) => {
    const here = column(id, branch, at);
    // Beside what they build on, so that the lines cross as little as possible.
    const beside = ({ requires }: Technology): number => { const ys = requires.flatMap((before) => PLACES.get(before)?.y ?? []); return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : LANES[lane]!; };
    here.sort((a, b) => beside(a) - beside(b) || (a.id < b.id ? -1 : 1));
    const from = LANES[lane]!;
    here.forEach((row, i) => PLACES.set(row.id, { x: x + GAP.edge + at * (NODE.width + GAP.across), y: from + i * (NODE.height + GAP.down) }));
  });
  const ways = paths.ways.filter(({ era }) => era === id), width = 2 * GAP.edge + Math.max(count, ways.length) * (NODE.width + GAP.across) - GAP.across, opener = technologies.find(({ signature }) => signature), asks = paths.crossroads.find(({ era }) => era === id)?.asks;
  ways.forEach((way, i) => PLACES.set(way.id, { x: x + GAP.edge + i * (NODE.width + GAP.across), y: WAYS_AT }));
  across += width;
  return { id, name, x, width, technologies, ways, ...(opener && { opener }), ...(asks && { asks }) };
});
export const WIDTH = across;

/** The line from one technology to what builds on it. */
export function line(from: string, to: string): string {
  const a = PLACES.get(from)!, b = PLACES.get(to)!, x1 = a.x + NODE.width, y1 = a.y + NODE.height / 2, x2 = b.x - 3, y2 = b.y + NODE.height / 2, bend = Math.max(22, (x2 - x1) * 0.45);
  return `M${x1} ${y1}C${x1 + bend} ${y1},${x2 - bend} ${y2},${x2} ${y2}`;
}
/** Everything that leads to this one, or that it leads to. */
export function chain(id: string, next: (id: string) => readonly string[]): Set<string> {
  const found = new Set<string>(), open = [...next(id)];
  for (let one = open.pop(); one !== undefined; one = open.pop()) if (!found.has(one)) { found.add(one); open.push(...next(one)); }
  return found;
}
