import { describe, expect, it } from 'vitest';
import { nextSettlement, pickAt, pickedLand, Selection } from './selection.ts';
import type { SettlementState } from './session-view.ts';

const place = (id: number, ...regions: number[]): SettlementState => ({
  id,
  name: `Place ${id}`,
  tier: 'Camp',
  roles: [],
  people: 10,
  regions,
  huts: [0, 0],
  homes: { room: 10, words: 'The first tents.', full: false },
  sites: [],
  work: [],
  stores: [],
  sharedWith: [],
  neighbours: [],
});
const places = [place(2, 40, 41), place(5, 7), place(9, 90)];

describe('what the player picked', () => {
  it('is a settlement anywhere on its land, and otherwise the land', () => {
    expect(pickAt(places, 41)).toEqual({ settlement: 2, region: 41 });
    expect(pickAt(places, 42)).toEqual({ region: 42 });
    expect(pickedLand(places, pickAt(places, 41))).toEqual([40, 41]);
    expect(pickedLand(places, { region: 41 })).toEqual([41]);
    expect(pickedLand(places, { settlement: 3, region: 1 })).toEqual([]);
    expect(pickedLand(places, undefined)).toEqual([]);
  });

  it('goes from settlement to settlement, and round again', () => {
    let picked = nextSettlement(places, undefined);
    const seen = [picked?.settlement];
    for (let i = 0; i < 3; i++) {
      picked = nextSettlement(places, picked);
      seen.push(picked?.settlement);
    }
    expect(seen).toEqual([2, 5, 9, 2]);
    expect(nextSettlement(places, { region: 7 })?.settlement).toBe(2);
    expect(nextSettlement([], undefined)).toBeUndefined();
  });

  it('is told to everyone who listens, only when it is different', () => {
    const selection = new Selection();
    let calls = 0;
    const stop = selection.subscribe(() => (calls += 1));
    selection.pick(undefined);
    selection.point(undefined);
    expect(calls).toBe(0);
    selection.pick({ region: 1 });
    selection.point({ region: 2 });
    expect(calls).toBe(2);
    stop();
    selection.pick(undefined);
    expect(calls).toBe(2);
    expect(selection.pointed).toEqual({ region: 2 });
  });
});
