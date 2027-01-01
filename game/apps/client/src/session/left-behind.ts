import type { NewSave } from './save-list.ts';

const PREFIX = 'alive.left.';

export interface Left {
  key: string;
  save: NewSave;
  file: Uint8Array;
}
type Place = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

/**
 * Holds the last save of a page that is being closed. The database needs a moment, which such a page
 * no longer has. This place answers at once, but is small, so `SaveShelf` empties it the next time.
 */
export class LeftBehind {
  readonly #place: Place | undefined;

  constructor(place = browserPlace()) {
    this.#place = place;
  }

  /** False where there is no room. */
  put(save: NewSave, file: Uint8Array): boolean {
    try {
      const text = JSON.stringify({ save, file: toText(file) });
      this.#place?.setItem(PREFIX + save.game, text);
      return this.#place !== undefined;
    } catch {
      return false;
    }
  }

  all(): Left[] {
    const keys = Array.from({ length: this.#place?.length ?? 0 }, (_, i) => this.#place?.key(i));
    return keys.flatMap((key) => {
      if (!key?.startsWith(PREFIX)) return [];
      try {
        const { save, file } = JSON.parse(this.#place?.getItem(key) ?? '') as {
          save: NewSave;
          file: string;
        };
        return [{ key, save, file: toBytes(file) }];
      } catch {
        this.forget(key);
        return [];
      }
    });
  }

  forget(key: string): void {
    this.#place?.removeItem(key);
  }
}

/** Bytes as letters, a piece at a time, as a call takes only so many arguments. */
function toText(file: Uint8Array): string {
  let text = '';
  for (let at = 0; at < file.length; at += 8192) {
    text += String.fromCharCode(...file.subarray(at, at + 8192));
  }
  return btoa(text);
}
const toBytes = (text: string): Uint8Array =>
  Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));

/** Even asking for it fails where a browser blocks storage. */
function browserPlace(): Place | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}
