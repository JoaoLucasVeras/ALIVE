import type { LearningOutlook, Speed, WorldSettings } from '@alive/sim';
import { SaveError } from '@alive/sim';
import type { DayCode, FromWorker, Reason, ScreenCommand, ToWorker } from './messages.ts';
import type { PlayerView, ViewChanges } from './player-view.ts';
import { applyChanges } from './player-view.ts';
import type { SessionView } from './session-view.ts';

/** What the player knows of the world now, and how the game is running. */
export interface WorldState extends PlayerView {
  /** The speed that is set. 0 is paused. */
  speed: Speed;
  /** The fingerprint of the last day that was followed from its beginning. */
  dayCode?: DayCode;
  /** What its people would learn from here on. Left out while they have no home. */
  learning?: LearningOutlook;
  /** Why the game cannot go on, after a fault in the simulation. */
  stopped?: string;
}

/** The part of a browser's `Worker` that is used here. Tests bring their own. */
export type Thread = Pick<Worker, 'postMessage' | 'terminate' | 'onmessage' | 'onerror'>;

/** The part of the page that says whether anyone can see it. */
export type Page = Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>;

export interface SessionOptions {
  /** How fast the game begins to run. Normal when left out. */
  speed?: Speed;
  thread?: Thread;
  /** The page the game is shown on. The game pauses while it is out of sight. */
  page?: Page | undefined;
}

const newThread = (): Thread =>
  new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'ALIVE world' });

/**
 * A game whose world runs in a thread of its own. This is the screen's side: it keeps what the
 * player knows, up to date with the changes that arrive, and passes commands on.
 *
 * While another browser tab is shown, or the window is minimised, the world stands still. It goes on
 * by itself at the speed that was set.
 *
 * Each session has its own thread and world. To start or load another game, make a new session,
 * and `close` this one when the new one is there. So a file that is refused costs nobody a game.
 */
export class WorkerSession implements Omit<SessionView<WorldState>, 'region'> {
  /** What the screen kept in the save that this game was loaded from. */
  readonly kept: unknown;
  readonly #thread: Thread;
  readonly #page: Page | undefined;
  readonly #look = (): void => this.#post({ type: 'hidden', hidden: this.#page?.hidden ?? false });
  #state: WorldState;
  readonly #listeners = new Set<(changes: ViewChanges) => void>();
  readonly #saves = new Map<number, WaitingSave>();
  #nextRequest = 1;
  #ended: string | undefined;
  /** The recording of a game that ended with a fault. */
  #lastRecording: Uint8Array | undefined;

  /** Makes a new world. Fails with the reason when the settings are not allowed. */
  static start(settings: WorldSettings, options: SessionOptions = {}): Promise<WorkerSession> {
    return WorkerSession.#open({ type: 'start', settings, speed: options.speed ?? 1 }, options);
  }

  /** Goes on with a saved world. Fails with a `SaveError` when the file cannot be used. */
  static load(file: Uint8Array, options: SessionOptions = {}): Promise<WorkerSession> {
    return WorkerSession.#open({ type: 'load', file, speed: options.speed ?? 1 }, options);
  }

  static #open(
    first: ToWorker,
    { thread = newThread(), page = globalThis.document }: SessionOptions,
  ): Promise<WorkerSession> {
    return new Promise((resolve, reject) => {
      const fail = (reason: Reason): void => {
        thread.terminate();
        reject(errorFrom(reason));
      };
      thread.onerror = ({ message }) =>
        fail({ message: message || 'The world could not be started.' });
      thread.onmessage = ({ data }: MessageEvent<FromWorker>) => {
        if (data.type === 'ready') resolve(new WorkerSession(thread, data, page));
        else if (data.type === 'refused') fail(data.reason);
      };
      thread.postMessage(first);
    });
  }

  private constructor(
    thread: Thread,
    { view, speed, learning, screen }: FromWorker & { type: 'ready' },
    page?: Page,
  ) {
    this.kept = screen;
    this.#thread = thread;
    this.#page = page;
    this.#state = { ...view, speed, ...(learning && { learning }) };
    thread.onmessage = ({ data }: MessageEvent<FromWorker>) => this.#hear(data);
    thread.onerror = ({ message }) => this.#stop(message || 'The world stopped.');
    page?.addEventListener('visibilitychange', this.#look);
    if (page?.hidden) this.#look();
  }

  /** The listener also gets what changed, for whoever does not want to compare. */
  subscribe(listener: (changes: ViewChanges) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  getState(): WorldState {
    return this.#state;
  }

  send(command: ScreenCommand): void {
    if (this.#ended === undefined) this.#post({ type: 'command', command });
  }

  /**
   * The world as a file, as it is when the request arrives. The game goes on meanwhile. `screen` is
   * plain data, which is there again as `kept` when the file is loaded.
   */
  save(screen?: unknown): Promise<Uint8Array> {
    return this.#ask((request) => ({ type: 'save', request, screen }));
  }

  /**
   * The game up to now as a recording: how it began and every command, for `readRecording`. It can
   * still be had after a fault in the rules, to look for the fault. A loaded game goes on with the
   * recording that is in its save.
   */
  recording(): Promise<Uint8Array> {
    return this.#lastRecording
      ? Promise.resolve(this.#lastRecording)
      : this.#ask((request) => ({ type: 'record', request }));
  }

  #ask(message: (request: number) => ToWorker): Promise<Uint8Array> {
    return new Promise((resolve, reject) => {
      if (this.#ended !== undefined) return reject(new Error(this.#ended));
      const request = this.#nextRequest++;
      this.#saves.set(request, { resolve, reject });
      this.#post(message(request));
    });
  }

  /** Ends the game and its thread. What was not saved is gone. */
  close(): void {
    this.#end('This game is closed.');
    this.#listeners.clear();
  }

  #post(message: ToWorker): void {
    this.#thread.postMessage(message);
  }

  #hear(message: FromWorker): void {
    if (this.#ended !== undefined) return;
    switch (message.type) {
      case 'changed': {
        const { changes, speed, dayCode, learning } = message;
        this.#state = {
          ...this.#state,
          ...applyChanges(this.#state, changes),
          speed,
          ...(dayCode && { dayCode }),
          ...(learning && { learning }),
        };
        return this.#announce(changes);
      }
      case 'saved':
        this.#saves.get(message.request)?.resolve(message.file);
        this.#saves.delete(message.request);
        return;
      case 'not saved':
        this.#saves.get(message.request)?.reject(errorFrom(message.reason));
        this.#saves.delete(message.request);
        return;
      case 'stopped':
        this.#lastRecording = message.recording;
        return this.#stop(message.reason.message);
    }
  }

  #stop(stopped: string): void {
    if (this.#ended !== undefined) return;
    this.#end(stopped);
    this.#state = { ...this.#state, speed: 0, stopped };
    this.#announce({ tick: this.#state.tick });
  }

  #end(why: string): void {
    this.#ended ??= why;
    this.#page?.removeEventListener('visibilitychange', this.#look);
    this.#thread.terminate();
    for (const { reject } of this.#saves.values()) reject(new Error(why));
    this.#saves.clear();
  }

  #announce(changes: ViewChanges): void {
    for (const listener of this.#listeners) listener(changes);
  }
}

interface WaitingSave {
  resolve: (file: Uint8Array) => void;
  reject: (error: Error) => void;
}

const errorFrom = ({ message, save }: Reason): Error =>
  save ? new SaveError(save.problem, save.madeBy) : new Error(message);
