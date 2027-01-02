import { cellToId } from '@alive/hex';
import type { Course } from './road-course.ts';
import type { RoadState, Stretch } from './road-look.ts';
import type { Front } from './road-crew.ts';
import type { RoadLink, SampleMap } from './sample-map.ts';

/**
 * Seconds to lay or pave a road through one region, at normal speed. Work that is done faster in
 * the rules is still drawn this slowly, so that it can be followed.
 */
export const PER_REGION = 9;
/** People go home when nothing was done for this long. */
const PATIENCE = 6;

/** How much of a road between two regions is drawn, from 0 to 1. */
interface Shown {
  laid: number;
  paved: number;
  /** The region from which the work goes on. */
  from: number | undefined;
}
type Act = 'laid' | 'paved';

const wanted = ({ done = 1, paved = 0 }: RoadLink): Record<Act, number> => ({
  laid: done,
  paved: Math.min(done, paved),
});

/** Lets the roads of a map grow as far as the real work has come, one region after another. */
export class RoadWork {
  #shown = new Map<number, Shown>();
  #size: SampleMap['size'];
  #waited = new Map<string, number>();

  constructor({ size }: SampleMap) {
    this.#size = size;
  }

  /** Takes in the roads there are. New ones are not drawn yet. */
  update({ roadLinks = [] }: SampleMap): void {
    const old = this.#shown;
    this.#shown = new Map(
      roadLinks.map((link) => {
        const before = old.get(link.id) ?? { laid: 0, paved: 0, from: undefined };
        const { laid, paved } = wanted(link);
        // What was paved or laid can be undone at once.
        return [
          link.id,
          { ...before, laid: Math.min(laid, before.laid), paved: Math.min(paved, before.paved) },
        ];
      }),
    );
  }

  /** Draws this road as far as it really is, at once. Tells whether that changed anything. */
  keepUp({ key, links }: Course): boolean {
    let changed = false;
    this.#waited.delete(key);
    for (const link of links) {
      const shown = this.#shown.get(link.id);
      const { laid, paved } = wanted(link);
      if (!shown || (shown.laid === laid && shown.paved === paved)) continue;
      Object.assign(shown, { laid, paved });
      changed = true;
    }
    return changed;
  }

  /** Goes on with the work on one road. Gives the place where people are at work, if any are. */
  advance(course: Course, seconds: number): Front | undefined {
    const { links, key } = course;
    for (const act of ['laid', 'paved'] as const) {
      const order = this.#fromStart(course, act) ? [...links.keys()] : [...links.keys()].reverse();
      const next = order.find((i) => this.#of(links[i])[act] < 1 && this.#isBegun(links[i], act));
      if (next === undefined) continue;
      const link = links[next] as RoadLink;
      const shown = this.#of(link);
      const end = order[0] === 0 ? next : next + 1;
      if (shown[act] === 0) shown.from = this.#idAt(course, end);
      const most = wanted(link)[act];
      if (shown[act] >= most) {
        const waited = (this.#waited.get(key) ?? 0) + seconds;
        this.#waited.set(key, waited);
        if (waited > PATIENCE) return undefined;
      } else {
        this.#waited.delete(key);
        shown[act] = Math.min(most, shown[act] + seconds / PER_REGION);
      }
      const [from, to] = this.#stretch(course, next, shown[act]);
      const backwards = this.#isBackwards(course, next);
      const each = course.length / links.length;
      // The carrier walks along all that is finished behind them.
      let begin = next;
      const step = backwards ? 1 : -1;
      while (this.#of(links[begin + step])[act] >= 1 && links[begin + step]) begin += step;
      return {
        from: (backwards ? begin + 1 : begin) * each,
        at: backwards ? from : to,
        cut: act === 'paved',
      };
    }
    return undefined;
  }

  /** What of a road is drawn now. */
  stateOf(course: Course): RoadState {
    const laid: Stretch[] = [];
    const planned: Stretch[] = [];
    const paved: Stretch[] = [];
    const paving: Stretch[] = [];
    const each = course.length / course.links.length;
    course.links.forEach((link, i) => {
      const shown = this.#of(link);
      const rest = (part: number): Stretch => {
        const [from, to] = this.#stretch(course, i, part);
        return this.#isBackwards(course, i) ? [i * each, from] : [to, (i + 1) * each];
      };
      if (shown.laid > 0) laid.push(this.#stretch(course, i, shown.laid));
      if (shown.laid < 1) planned.push(rest(shown.laid));
      if (shown.paved > 0) paved.push(this.#stretch(course, i, shown.paved));
      if (shown.paved < 1 && wanted(link).paved > 0 && shown.laid >= 1) {
        paving.push(rest(shown.paved));
      }
    });
    return { laid: join(laid), planned: join(planned), paved: join(paved), paving: join(paving) };
  }

  #of(link: RoadLink | undefined): Shown {
    return (link && this.#shown.get(link.id)) ?? { laid: 0, paved: 0, from: undefined };
  }

  #isBegun(link: RoadLink | undefined, act: Act): boolean {
    return link !== undefined && (act === 'laid' || wanted(link).paved > 0);
  }

  /** Work goes on from the end that is finished, and else from the start. */
  #fromStart({ links }: Course, act: Act): boolean {
    const [first, last] = [links[0], links.at(-1)];
    if (!first || !last || links.length === 1 || this.#of(first)[act] >= 1) return true;
    return this.#of(last)[act] < 1 && wanted(last)[act] <= wanted(first)[act];
  }

  #idAt({ cells }: Course, i: number): number | undefined {
    const cell = cells[i];
    return cell && cellToId(this.#size, cell);
  }

  /** Whether the road through this region was begun at its far end. */
  #isBackwards(course: Course, i: number): boolean {
    const { from } = this.#of(course.links[i]);
    return from !== undefined && from === this.#idAt(course, i + 1);
  }

  #stretch(course: Course, i: number, part: number): Stretch {
    const each = course.length / course.links.length;
    return this.#isBackwards(course, i)
      ? [(i + 1 - part) * each, (i + 1) * each]
      : [i * each, (i + part) * each];
  }
}

/** One stretch where several touch. */
function join(parts: readonly Stretch[]): Stretch[] {
  const joined: Stretch[] = [];
  for (const [from, to] of parts) {
    const last = joined.at(-1);
    if (last && from - last[1] < 1e-6) joined[joined.length - 1] = [last[0], to];
    else if (to > from) joined.push([from, to]);
  }
  return joined;
}
