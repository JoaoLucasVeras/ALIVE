import type { Fx } from './fx.ts';
import type { Store } from './store.ts';

/** Somebody on the way over the map. The step that sends caravans adds its kind. */
export type Mover = Scout | Settlers;

interface OnTheWay {
  id: number;
  civ: number;
  /** The settlement they come from. */
  home: number;
  /** Where they are now, and the region beside it they are walking to. */
  region: number;
  to: number;
  /** The ticks on which they set off from `region` and get to `to`. */
  left: number;
  arrives: number;
  /** The day they left home. */
  since: number;
}

/** One worker who looks at new land and comes home. Until then they still count as people of their home. */
export interface Scout extends OnTheWay {
  kind: 'scout';
  /** The tick by which they are back. */
  back: number;
  /** `priority` only when nobody would have gone yet with Exploration at Normal. */
  cause: 'priority' | 'need';
  /** The regions nobody of their people had seen before them, sorted. */
  found: number[];
}

/** People who have left their home to found a new place. They live from what they carry. */
export interface Settlers extends OnTheWay {
  kind: 'settlers';
  /** The region where they want to live, or a place of their people when they found none. */
  goal: number;
  people: Fx;
  goods: Store['goods'];
  /** `priority` only when nobody would have gone with Expansion at Normal, and `full` when home was crowded. */
  cause: 'priority' | 'full';
}

/** A tick that no game reaches. */
const NEVER = 1_000_000_000;

/** A scout who stands still, until they are told where to go. */
export function createScout(id: number, civ: number, region: number, home = civ): Scout {
  return {
    ...{ id, civ, kind: 'scout', home, region, to: region, left: 0 },
    ...{ arrives: NEVER, since: 0, back: NEVER },
    ...{ cause: 'need', found: [] },
  };
}
