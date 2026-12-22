/** A queue that always gives its smallest key first. Equal keys come out by id. */
export class Heap {
  readonly #keys: number[] = [];
  readonly #ids: number[] = [];

  get size(): number {
    return this.#ids.length;
  }

  push(key: number, id: number): void {
    let at = this.#ids.length;
    this.#keys.push(key);
    this.#ids.push(id);
    while (at > 0) {
      const parent = (at - 1) >> 1;
      if (!this.#before(at, parent)) break;
      this.#swap(at, parent);
      at = parent;
    }
  }

  /** The id with the smallest key, taken out. */
  pop(): number | undefined {
    const first = this.#ids[0];
    const last = this.#ids.length - 1;
    if (last < 0) return undefined;
    this.#swap(0, last);
    this.#keys.pop();
    this.#ids.pop();
    for (let at = 0; ;) {
      const left = 2 * at + 1;
      if (left >= last) return first;
      const child = left + 1 < last && this.#before(left + 1, left) ? left + 1 : left;
      if (!this.#before(child, at)) return first;
      this.#swap(at, child);
      at = child;
    }
  }

  #before(a: number, b: number): boolean {
    const difference = (this.#keys[a] as number) - (this.#keys[b] as number);
    return (
      difference < 0 || (difference === 0 && (this.#ids[a] as number) < (this.#ids[b] as number))
    );
  }

  #swap(a: number, b: number): void {
    for (const list of [this.#keys, this.#ids]) {
      const held = list[a] as number;
      list[a] = list[b] as number;
      list[b] = held;
    }
  }
}
