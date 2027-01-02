/** Somebody on the way over the map. The steps that send settlers and caravans add their kinds. */
export interface Mover {
  id: number;
  civ: number;
  kind: 'scout';
  /** The settlement they come from and go back to. */
  home: number;
  /** Where they are now, and the region beside it they are walking to. */
  region: number;
  to: number;
  /** The ticks on which they set off from `region` and get to `to`. */
  left: number;
  arrives: number;
  /** The day they left home, and the tick by which they are back. */
  since: number;
  back: number;
  /** `priority` only when nobody would have gone yet with Exploration at Normal. */
  cause: 'priority' | 'need';
  /** The regions nobody of their people had seen before them, sorted. */
  found: number[];
}

/** A tick that no game reaches. */
const NEVER = 1_000_000_000;

/** A scout who stands still, until they are told where to go. */
export function createScout(id: number, civ: number, region: number, home = civ): Mover {
  return {
    ...{ id, civ, kind: 'scout', home, region, to: region, left: 0 },
    ...{ arrives: NEVER, since: 0, back: NEVER },
    ...{ cause: 'need', found: [] },
  };
}
