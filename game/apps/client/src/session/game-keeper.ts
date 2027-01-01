import type { Speed } from '@alive/sim';
import { GAME_VERSION } from '@alive/sim';
import type { LeftBehind } from './left-behind.ts';
import type { KeptGame, LiveSession } from './live-session.ts';
import type { NewSave, SaveInfo } from './save-list.ts';
import { SAVE_EVERY } from './save-list.ts';
import type { SaveShelf } from './save-shelf.ts';
import type { Page, WorkerSession } from './worker-session.ts';

/** Where the map was looked at. */
export interface View {
  x: number;
  y: number;
  zoom: number;
}

/** What a save keeps for the screen, beside the world. */
export interface KeptScreen {
  game: string;
  course: string;
  panels: KeptGame;
  speed: Speed;
  view?: View;
}

export interface KeeperOptions {
  world: Pick<WorkerSession, 'getState' | 'save' | 'recording'>;
  session: Pick<LiveSession, 'getState' | 'kept' | 'send'>;
  shelf: SaveShelf;
  left: LeftBehind;
  /** Left out for a game that begins here. */
  kept?: Pick<KeptScreen, 'game' | 'course'>;
  /** The page, and the window it is in. */
  page?: Page;
  frame?: Pick<Window, 'addEventListener' | 'removeEventListener'>;
  now?: () => number;
}

/** How often it looks whether it is time to save, in milliseconds. */
const LOOK_EVERY = 1000;
/** How old the save may be that is ready for a page that closes, in milliseconds of play. */
const READY_EVERY = 5000;

/** Something that is the same nowhere else. */
export const newMark = (): string =>
  `${Date.now().toString(36)}-${Math.floor(Math.random() * 2 ** 40).toString(36)}`;

/**
 * Saves one game: when the player asks, after every five minutes of play, and when they leave. It
 * also holds the game still while the saves are open.
 */
export class GameKeeper {
  readonly #options: KeeperOptions;
  readonly #game: string;
  readonly #course: string;
  readonly #now: () => number;
  readonly #timer: ReturnType<typeof setInterval>;
  readonly #listeners = new Set<() => void>();
  /** Milliseconds of play since the last save of the clock, and since the last one made ready. */
  #played = 0;
  #sinceReady = READY_EVERY;
  #ready: { save: NewSave; file: Uint8Array } | undefined;
  #making = false;
  #lastTick: number;
  /** The moment that the save had, for a game that was loaded. */
  readonly #from: number;
  #problem: string | undefined;
  #heldSpeed: Speed | undefined;
  /** Where the map is looked at. The map sets it, as it comes after the game. */
  view: (() => View) | undefined;

  constructor(options: KeeperOptions) {
    this.#options = options;
    this.#game = options.kept?.game ?? newMark();
    this.#course = options.kept?.course ?? newMark();
    this.#now = options.now ?? Date.now;
    this.#from = this.#lastTick = this.#tick;
    this.#timer = setInterval(this.#look, LOOK_EVERY);
    options.page?.addEventListener('visibilitychange', this.#hidden);
    options.frame?.addEventListener('pagehide', this.#closing);
  }

  get game(): string {
    return this.#game;
  }

  /** Why the last automatic save failed. Undefined after one that worked. */
  get problem(): string | undefined {
    return this.#problem;
  }

  /** The newest save of this course of the game. */
  get last(): SaveInfo | undefined {
    return this.#options.shelf.list.find(({ course }) => course === this.#course);
  }

  /** Calls back when `problem` changes. */
  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** Saves with the player's own name for it. Fails with a message for the player. */
  async save(name: string): Promise<void> {
    await this.#keep({ name });
  }

  /** Saves before another game takes the place of this one. */
  async leave(): Promise<void> {
    if (!this.#stopped) await this.#keep({ leaving: true });
  }

  /** The game as it is now, as a file to download. */
  async file(): Promise<Uint8Array> {
    return (await this.#make({})).file;
  }

  recording(): Promise<Uint8Array> {
    return this.#options.world.recording();
  }

  /** Time stands still while the player is busy with the saves. */
  hold(): void {
    if (this.#heldSpeed !== undefined) return;
    this.#heldSpeed = this.#options.session.getState().speed;
    this.#options.session.send({ type: 'SetSpeed', speed: 0 });
  }

  goOn(): void {
    if (this.#heldSpeed === undefined) return;
    this.#options.session.send({ type: 'SetSpeed', speed: this.#heldSpeed });
    this.#heldSpeed = undefined;
  }

  /** Stops saving by itself. */
  close(): void {
    clearInterval(this.#timer);
    this.#options.page?.removeEventListener('visibilitychange', this.#hidden);
    this.#options.frame?.removeEventListener('pagehide', this.#closing);
    this.#listeners.clear();
  }

  get #tick(): number {
    return this.#options.world.getState().tick;
  }

  get #stopped(): boolean {
    return this.#options.world.getState().stopped !== undefined;
  }

  /** Counts only time in which the world went on. */
  readonly #look = (): void => {
    if (this.#tick === this.#lastTick || this.#stopped) return;
    this.#lastTick = this.#tick;
    this.#played += LOOK_EVERY;
    this.#sinceReady += LOOK_EVERY;
    if (this.#played >= SAVE_EVERY) {
      this.#played = 0;
      void this.#saveByItself({});
    } else if (this.#sinceReady >= READY_EVERY && !this.#making) {
      this.#sinceReady = 0;
      this.#making = true;
      void this.#make({ leaving: true })
        .then((ready) => void (this.#ready = ready))
        .catch((error: unknown) => console.error(error))
        .finally(() => (this.#making = false));
    }
  };

  readonly #hidden = (): void => {
    if (this.#options.page?.hidden && !this.#stopped && this.#isNew(this.#tick)) {
      void this.#saveByItself({ leaving: true });
    }
  };

  /** The page has no time left, so what is ready must do. */
  readonly #closing = (): void => {
    const ready = this.#ready;
    if (ready && this.#isNew(ready.save.tick)) this.#options.left.put(ready.save, ready.file);
  };

  /** Whether there is no save of this moment or a later one yet. */
  #isNew(tick: number): boolean {
    return tick > Math.max(this.#from, this.last?.tick ?? 0);
  }

  async #saveByItself(how: Pick<NewSave, 'leaving'>): Promise<void> {
    let problem: string | undefined;
    try {
      await this.#keep(how);
    } catch (error) {
      console.error(error);
      problem = messageOf(error);
    }
    if (problem === this.#problem) return;
    this.#problem = problem;
    for (const listener of this.#listeners) listener();
  }

  async #keep(how: Pick<NewSave, 'name' | 'leaving'>): Promise<void> {
    const { save, file } = await this.#make(how);
    await this.#options.shelf.add(save, file);
  }

  async #make(
    how: Pick<NewSave, 'name' | 'leaving'>,
  ): Promise<{ save: NewSave; file: Uint8Array }> {
    const { world, session } = this.#options;
    const { civ, date, settlements, speed } = session.getState();
    const view = this.view?.();
    const save = {
      ...how,
      ...{ game: this.#game, course: this.#course, people: civ, date },
      count: settlements.reduce((sum, { people }) => sum + people, 0),
      ...{ tick: this.#tick, at: this.#now(), version: GAME_VERSION },
    };
    const kept: KeptScreen = {
      ...{ game: this.#game, course: this.#course, panels: session.kept },
      speed: this.#heldSpeed ?? speed,
      ...(view && { view }),
    };
    const file = await world.save(kept);
    return { save: { ...save, size: file.length }, file };
  }
}

export const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);
