import type { NewSave, SaveInfo } from './save-list.ts';

/** Where saves are kept. What fails, fails with an error whose message is for the player. */
export interface SaveStore {
  list(): Promise<SaveInfo[]>;
  file(id: number): Promise<Uint8Array>;
  /** Adds a save and takes others away in one step: either all of it happens, or nothing. */
  add(save: NewSave, file: Uint8Array, remove: readonly number[]): Promise<SaveInfo>;
  remove(id: number): Promise<void>;
}

/** The list and the files are apart, so the list can be read without the files. */
const [LIST, FILES] = ['list', 'files'];

/** Keeps saves in this browser, in its database. Fails where the browser does not allow one. */
export async function openSaveStore(name = 'alive-saves'): Promise<SaveStore> {
  // Even asking for it fails where a browser blocks storage.
  const opening = indexedDB.open(name, 1);
  opening.onupgradeneeded = () => {
    opening.result.createObjectStore(LIST, { keyPath: 'id', autoIncrement: true });
    opening.result.createObjectStore(FILES);
  };
  const db = await answer(opening);
  // Another tab may bring a later version of the database.
  db.onversionchange = () => db.close();

  const change = (what: (list: IDBObjectStore, files: IDBObjectStore) => void): Promise<void> =>
    new Promise((resolve, reject) => {
      const step = db.transaction([LIST, FILES], 'readwrite');
      step.oncomplete = () => resolve();
      step.onabort = () => reject(toldToPlayer(step.error));
      what(step.objectStore(LIST), step.objectStore(FILES));
    });
  return {
    list: () => answer(db.transaction(LIST).objectStore(LIST).getAll() as IDBRequest<SaveInfo[]>),
    async file(id) {
      const files = db.transaction(FILES).objectStore(FILES);
      const file = await answer(files.get(id) as IDBRequest<Uint8Array | undefined>);
      if (!file) throw new Error('This save is not in this browser any more.');
      return file;
    },
    async add(save, file, remove) {
      let id = 0;
      await change((list, files) => {
        for (const old of remove) {
          list.delete(old);
          files.delete(old);
        }
        const added = list.add(save);
        added.onsuccess = () => {
          id = Number(added.result);
          files.add(file, id);
        };
      });
      return { ...save, id };
    },
    remove: (id) =>
      change((list, files) => {
        list.delete(id);
        files.delete(id);
      }),
  };
}

const answer = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(toldToPlayer(request.error));
  });

export const NO_ROOM = 'This browser has no room left.';
export const NOT_ALLOWED = 'This browser does not let the game keep saves.';

const toldToPlayer = (error: DOMException | null): Error =>
  new Error(error?.name === 'QuotaExceededError' ? NO_ROOM : NOT_ALLOWED, { cause: error });

/** Keeps saves only until the page is closed. For tests. */
export function memoryStore(): SaveStore & { fails?: string } {
  let nextId = 1;
  const saves = new Map<number, { info: SaveInfo; file: Uint8Array }>();
  const store: ReturnType<typeof memoryStore> = {
    list: () => Promise.resolve([...saves.values()].map(({ info }) => info)),
    file(id) {
      const file = saves.get(id)?.file;
      return file ? Promise.resolve(file) : Promise.reject(new Error('gone'));
    },
    add(save, file, remove) {
      if (store.fails !== undefined) return Promise.reject(new Error(store.fails));
      for (const id of remove) saves.delete(id);
      const info = { ...save, id: nextId++ };
      saves.set(info.id, { info, file });
      return Promise.resolve(info);
    },
    remove: (id) => Promise.resolve(void saves.delete(id)),
  };
  return store;
}
