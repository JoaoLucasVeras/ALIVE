import type { GameData, ToolTier } from '@alive/data';
import { learningOf } from '../ai/way-of-life.ts';
import type { Fx } from '../fx.ts';
import { add, div, fx, min, mul, sub } from '../fx.ts';
import { dayOf } from '../season.ts';
import type { Settlement } from '../settlement.ts';
import type { Store } from '../store.ts';
import { amountOf, takeOut } from '../store.ts';
import type { World } from '../world.ts';

const BY_HAND = fx(1);
type Tool = ToolTier & { good: string; lifetimeDays: Fx };

/**
 * Everyone with a job wears out a little of a tool, and works faster for it. The best tools go first.
 * Places that share a store share its tools, so all of them work at the same rate. When there are too
 * few, only part of the work goes faster, and with none everybody works by hand. People who try new
 * ideas all the time get less done.
 */
export function handOutTools(world: World, { tools }: Pick<GameData, 'tools'>): void {
  const best = tools.filter(isTool).sort((a, b) => b.workMultiplier - a.workMultiplier);
  for (const home of world.settlements) home.workRate = BY_HAND;
  for (const store of world.stores) {
    const homes = world.settlements.filter((home) => home.store === store.id);
    const workers = homes.reduce((sum, home) => sum + workersAt(home), 0);
    if (workers === 0) continue;
    const rate = useTools(store, fx(workers), dayOf(world), best);
    for (const home of homes) {
      const people = world.civilisations.find(({ id }) => id === home.civ);
      home.workRate = people ? mul(rate, learningOf(people.habits).work) : rate;
    }
  }
}

/** Takes a day's wear out of a store, and says how fast its people work. */
function useTools(store: Store, workers: Fx, day: number, best: readonly Tool[]): Fx {
  let without = workers;
  let extra = fx(0);
  for (const { good, workMultiplier, lifetimeDays } of best) {
    const held = amountOf(store, good);
    if (held === 0 || without === 0) continue;
    const wear = wornOn(day, without, lifetimeDays);
    const equipped = held >= wear ? without : div(mul(without, held), wear);
    takeOut(store, good, min(held, wear));
    extra = add(extra, mul(equipped, sub(workMultiplier, BY_HAND)));
    without = sub(without, equipped);
  }
  return add(BY_HAND, div(extra, workers));
}

/**
 * How many tools wear out on one day. A worker's thirtieth of a tool does not fit in thousandths, so
 * the days take turns: 0.033, 0.033, 0.034. After a lifetime exactly one tool for each worker is gone.
 */
function wornOn(day: number, workers: Fx, lifetime: Fx): Fx {
  const until = (days: number): Fx => div(mul(fx(days), workers), lifetime);
  return sub(until(day + 1), until(day));
}

const workersAt = ({ jobs }: Settlement): number =>
  jobs.reduce((sum, { workers }) => sum + workers, 0);

const isTool = (tier: ToolTier): tier is Tool => tier.good !== null && tier.lifetimeDays !== null;
