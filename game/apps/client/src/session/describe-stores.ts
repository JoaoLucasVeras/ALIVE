import type { Fx, Settlement, Store } from '@alive/sim';
import { add, fx, toNumber } from '@alive/sim';
import { DESIGN } from './design-data.ts';
import type { StoreState } from './session-view.ts';

const FOODS = [...DESIGN.resources, ...DESIGN.goods].filter((row) => row.food).map(({ id }) => id);
const TOOLS = DESIGN.tools.flatMap(({ good }) => (good === null ? [] : [good]));

/**
 * The boxes of the top bar, in the order of the mockup. Wood and stone come and go with every building,
 * so only food and tools say when they run out.
 */
const BOXES = [
  { id: 'food', name: 'Food', goods: FOODS, runsOut: true },
  { id: 'wood', name: 'Wood', goods: ['wood'], runsOut: false },
  { id: 'stone', name: 'Stone', goods: ['stone'], runsOut: false },
  { id: 'tools', name: 'Tools', goods: TOOLS, runsOut: true },
] as const;

/** "As now" means the average of this many days, so one busy day does not count as a trend. */
const TREND_DAYS = 5;

/** What the boxes held on the last few days, to tell which way they go. */
export class StoreHistory {
  #days: readonly { day: number; held: readonly Fx[] }[];

  /** For a game that was saved, give what `kept` was then. */
  constructor(kept: StoreHistory['kept'] = []) {
    this.#days = kept;
  }

  /** Everything it knows, as plain data for a save. */
  get kept(): readonly { day: number; held: readonly Fx[] }[] {
    return this.#days;
  }

  /** Call it with the stores of a day. Only the first call on each day counts. */
  note(day: number, stores: readonly Store[]): void {
    if (this.#days.at(-1)?.day === day) return;
    const held = BOXES.map(({ goods }) => heldIn(stores, goods));
    this.#days = [...this.#days, { day, held }].slice(-TREND_DAYS - 1);
  }

  /** What a box loses in a day, or nothing when it does not go down or was not watched for long. */
  lossOf(box: number): number {
    const [first, last] = [this.#days[0], this.#days.at(-1)];
    if (!first || !last || this.#days.length <= TREND_DAYS) return 0;
    return Math.max(0, ((first.held[box] ?? 0) - (last.held[box] ?? 0)) / (last.day - first.day));
  }
}

/** What the whole people has. Undefined while it has no store. What it never had is left out. */
export function describeStores(
  stores: readonly Store[],
  settlements: readonly Settlement[],
  history?: StoreHistory,
): StoreState[] | undefined {
  if (stores.length === 0) return undefined;
  const groups = new Set(settlements.flatMap(({ foodGroups }) => foodGroups)).size;
  return BOXES.flatMap(({ id, name, goods, runsOut }, box): StoreState[] => {
    const held = heldIn(stores, goods);
    const loss = runsOut ? (history?.lossOf(box) ?? 0) : 0;
    if (held === 0 && loss === 0 && id !== 'food') return [];
    return [
      {
        ...{ id, name, amount: Math.floor(toNumber(held)) },
        ...(loss > 0 && { daysLeft: Math.floor(held / loss) }),
        ...(id === 'food' && { foodGroups: groups }),
      },
    ];
  });
}

const heldIn = (stores: readonly Store[], goods: readonly string[]): Fx =>
  stores
    .flatMap((store) => store.goods)
    .filter(({ good }) => goods.includes(good))
    .reduce((sum: Fx, { amount }) => add(sum, amount), fx(0));
