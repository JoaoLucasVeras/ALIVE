import { otherVersion, SaveError } from '@alive/sim';
import type { LeftBehind } from './left-behind.ts';
import type { NewSave, SaveInfo } from './save-list.ts';
import { newestFirst, replacedBy } from './save-list.ts';
import type { SaveStore } from './save-store.ts';
import { NOT_ALLOWED } from './save-store.ts';

/** All saves in this browser, for the screens that show them. */
export class SaveShelf {
  readonly #store: SaveStore | undefined;
  /** What was being saved when a page was closed. */
  readonly #left: LeftBehind | undefined;
  #list: readonly SaveInfo[] = [];
  /** Saves that turned out to be unusable, and why. */
  readonly #refused = new Map<number, string>();
  readonly #listeners = new Set<() => void>();
  /** Changes wait for each other, so that each knows what the one before it left. */
  #queue: Promise<unknown> = Promise.resolve();

  /** Without a `store`, as in a browser that allows none, the list stays empty and saving fails. */
  static async open(store?: SaveStore, left?: LeftBehind): Promise<SaveShelf> {
    const shelf = new SaveShelf(store, left);
    if (shelf.works) await shelf.look().catch((error: unknown) => console.error(error));
    return shelf;
  }

  private constructor(store?: SaveStore, left?: LeftBehind) {
    this.#store = store;
    this.#left = left;
  }

  /** Newest first. */
  get list(): readonly SaveInfo[] {
    return this.#list;
  }

  /** Whether this browser can keep saves at all. */
  get works(): boolean {
    return this.#store !== undefined;
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** Reads the list again, as another tab may have changed it, and takes in what was left behind. */
  look(): Promise<void> {
    return this.#inTurn(async (store) => {
      this.#list = (await store.list()).sort(newestFirst);
      for (const { key, save, file } of this.#left?.all() ?? []) {
        // The save from leaving may have been finished after all.
        const done = this.#list.some(
          ({ game, course, tick }) =>
            game === save.game && course === save.course && tick >= save.tick,
        );
        if (!done) await this.#add(store, save, file);
        this.#left?.forget(key);
      }
      this.#tell();
    });
  }

  add(save: NewSave, file: Uint8Array): Promise<SaveInfo> {
    return this.#inTurn(async (store) => {
      // Another tab may have saved the same game.
      this.#list = (await store.list()).sort(newestFirst);
      const added = await this.#add(store, save, file);
      this.#tell();
      return added;
    });
  }

  remove(id: number): Promise<void> {
    return this.#inTurn(async (store) => {
      await store.remove(id);
      this.#list = this.#list.filter((save) => save.id !== id);
      this.#tell();
    });
  }

  file(id: number): Promise<Uint8Array> {
    return this.#inTurn((store) => store.file(id));
  }

  /** Why a save cannot be loaded, as far as anybody knows yet. */
  problem({ id, version }: SaveInfo): string | undefined {
    return this.#refused.get(id) ?? otherVersion(version)?.message;
  }

  /** Remembers that a save could not be loaded, so that the list says so. */
  refuse(id: number, error: unknown): void {
    if (!(error instanceof SaveError)) return;
    this.#refused.set(id, error.message);
    this.#tell();
  }

  async #add(store: SaveStore, save: NewSave, file: Uint8Array): Promise<SaveInfo> {
    const old = replacedBy(save, this.#list);
    const added = await store.add(save, file, old);
    this.#list = [added, ...this.#list.filter(({ id }) => !old.includes(id))].sort(newestFirst);
    return added;
  }

  #inTurn<T>(work: (store: SaveStore) => Promise<T>): Promise<T> {
    const store = this.#store;
    if (!store) return Promise.reject(new Error(NOT_ALLOWED));
    const done = this.#queue.then(() => work(store));
    this.#queue = done.catch(() => undefined);
    return done;
  }

  #tell(): void {
    for (const listener of this.#listeners) listener();
  }
}
