import type { SettlementState } from './session-view.ts';

/** What the player picked: a settlement, or only land. */
export type Picked =
  | {
      settlement: number;
      /** Which of its regions was clicked. */
      region: number;
    }
  | { settlement?: undefined; region: number };

/** The region under the mouse. */
export interface Pointed {
  region: number;
  /** Where on the screen its card belongs, once the mouse has rested there. */
  card?: { x: number; y: number };
}

/**
 * What the player picked and points at. The map and the panels share it. It is not part of the
 * game: nobody else sees it, and it is not saved.
 */
export class Selection {
  #picked: Picked | undefined;
  #pointed: Pointed | undefined;
  readonly #listeners = new Set<() => void>();

  get picked(): Picked | undefined {
    return this.#picked;
  }

  get pointed(): Pointed | undefined {
    return this.#pointed;
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  pick(picked: Picked | undefined): void {
    if (picked === this.#picked) return;
    this.#picked = picked;
    this.#announce();
  }

  point(pointed: Pointed | undefined): void {
    if (pointed === this.#pointed) return;
    this.#pointed = pointed;
    this.#announce();
  }

  #announce(): void {
    for (const listener of this.#listeners) listener();
  }
}

/** What a click on a region picks: the settlement there, or else the land. */
export function pickAt(settlements: readonly SettlementState[], region: number): Picked {
  const home = settlements.find(({ regions }) => regions.includes(region));
  return home ? { settlement: home.id, region } : { region };
}

/** The settlement after the picked one, and after the last one the first again. */
export function nextSettlement(
  settlements: readonly SettlementState[],
  picked: Picked | undefined,
): Picked | undefined {
  const at = settlements.findIndex(({ id }) => id === picked?.settlement);
  const next = settlements[(at + 1) % settlements.length];
  const region = next?.regions[0];
  return next && region !== undefined ? { settlement: next.id, region } : undefined;
}

/** The regions to draw a line around. A settlement is picked as a whole. */
export function pickedLand(
  settlements: readonly SettlementState[],
  picked: Picked | undefined,
): readonly number[] {
  if (!picked) return [];
  if (picked.settlement === undefined) return [picked.region];
  return settlements.find(({ id }) => id === picked.settlement)?.regions ?? [];
}
