import type { PlayerCommand } from '@alive/sim';
import { checkCommand, TICKS_PER_DAY } from '@alive/sim';
import type { KeptNews } from './advisor-news.ts';
import { AdvisorNews } from './advisor-news.ts';
import { describeGame, nameOfPeople } from './describe-game.ts';
import { describeRegion } from './describe-region.ts';
import { StoreHistory } from './describe-stores.ts';
import { sameData } from './same-data.ts';
import type { GameState, RegionState, SessionView } from './session-view.ts';
import type { KeptWays } from './way-changes.ts';
import { WayHistory } from './way-changes.ts';
import type { WorkerSession } from './worker-session.ts';

export interface KeptGame {
  stores: StoreHistory['kept'];
  ways: KeptWays;
  news: KeptNews;
}

/**
 * The real game for the panels: turns what the player knows of the world into what they show. It
 * tells them only when something they show is different, not on every tick, and a part that did not
 * change stays the same object.
 */
export class LiveSession implements SessionView {
  readonly #world: WorkerSession;
  readonly #listeners = new Set<() => void>();
  readonly #history: StoreHistory;
  readonly #ways: WayHistory;
  readonly #news: AdvisorNews;
  #state: GameState;

  /** For a game that was saved, give what `kept` was then. */
  constructor(world: WorkerSession, kept?: KeptGame) {
    this.#world = world;
    this.#history = new StoreHistory(kept?.stores);
    this.#ways = new WayHistory(kept?.ways);
    this.#news = new AdvisorNews(kept?.news);
    this.#state = this.#describe();
    world.subscribe(({ regions }) => this.#read(regions !== undefined));
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  getState(): GameState {
    return this.#state;
  }

  /** What the panels know that is not in the world, such as the messages. Plain data for a save. */
  get kept(): KeptGame {
    return { stores: this.#history.kept, ways: this.#ways.kept, news: this.#news.kept };
  }

  region(id: number): RegionState | undefined {
    return describeRegion(this.#world.getState(), id, this.#state.civ);
  }

  send(command: PlayerCommand): void {
    if (!checkCommand(command, this.#state.guidance)) this.#world.send(command);
  }

  #describe(): GameState {
    const world = this.#world.getState();
    const day = Math.floor(world.tick / TICKS_PER_DAY);
    this.#history.note(day, world.stores);
    this.#ways.note(day, world.civilisation.habits);
    this.#news.note(world, this.#history, nameOfPeople(world.civilisation));
    return describeGame(world, this.#history, this.#ways, this.#news);
  }

  /** `land` is true when regions changed. Those are not in the state, but panels may show one. */
  #read(land: boolean): void {
    const next = keepSame(this.#state, this.#describe());
    if (next === this.#state && !land) return;
    this.#state = next;
    for (const listener of this.#listeners) listener();
  }
}

/** The new state, with every part that holds the same as before replaced by the old object. */
function keepSame(before: GameState, now: GameState): GameState {
  if (sameData(before, now)) return before;
  const parts = Object.entries(now).map(([name, part]) => {
    const old: unknown = before[name as keyof GameState];
    return [name, sameData(old, part) ? old : part];
  });
  return Object.fromEntries(parts) as GameState;
}
