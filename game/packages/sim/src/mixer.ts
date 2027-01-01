import { inOrder } from './canonical.ts';

/**
 * The names of the fields of an object. Thousands of regions have the same ones, so they are sorted
 * and turned into numbers once.
 */
class Shape {
  known = false;
  names: string[] = [];
  low = 0;
  high = 0;
  #last = '';
  #lastShape: Shape | undefined;
  readonly #more = new Map<string, Shape>();

  /** The shape with one more field. Nearly always the same one as the last time. */
  with(name: string): Shape {
    if (this.#lastShape && name === this.#last) return this.#lastShape;
    let shape = this.#more.get(name);
    if (!shape) this.#more.set(name, (shape = new Shape()));
    this.#last = name;
    return (this.#lastShape = shape);
  }
}

export type Halves = readonly [a: number, b: number];

/**
 * Turns plain data into a short code, one value at a time. It reads the numbers themselves, which
 * is much faster than writing them down as text first.
 *
 * The code is two 32-bit halves, and every value moves both on by one step. A step can always be
 * undone, so two different numbers never lead from the same halves to the same halves. That is why
 * one changed number always gives another code. Any other change does too, but for a chance too
 * small to matter.
 *
 * It refuses what `canonical` refuses, and gives equal codes for data with equal canonical text.
 */
export class Mixer {
  #a = 0x9e3779b9;
  #b = 0x243f6a88;
  readonly #shapes = new Shape();

  /** With the `halves` of another one it goes on where that one was. */
  constructor(halves?: Halves) {
    if (halves) [this.#a, this.#b] = halves;
  }

  get halves(): Halves {
    return [this.#a, this.#b];
  }

  /** The code so far, as 16 hexadecimal digits. */
  get code(): string {
    return hex(this.#a) + hex(this.#b);
  }

  add(value: unknown): void {
    if (typeof value === 'number') {
      const low = value | 0;
      if (low === value) this.#step(low, low >> 31);
      else if (Number.isSafeInteger(value)) this.#step(low, Math.floor(value / 2 ** 32));
      else throw new TypeError('not a whole number');
    } else if (typeof value === 'string') this.#addText(value);
    else if (typeof value === 'boolean') this.#step(value ? 1 : 0, KIND.boolean);
    else if (value === null) this.#step(0, KIND.null);
    else if (Array.isArray(value)) this.addPart(value, 0, 1);
    else if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
      const fields = value as Record<string, unknown>;
      const shape = this.#shapeOf(fields);
      this.#step(shape.low, KIND.object);
      this.#step(shape.high, KIND.object);
      for (const key of shape.names) this.add(fields[key]);
    } else throw new TypeError('not plain data');
  }

  /** Adds the length of a list, and of its items every `parts`th one, from item `part` on. */
  addPart(list: readonly unknown[], part: number, parts: number): void {
    this.#step(list.length, KIND.list);
    for (let i = part; i < list.length; i += parts) {
      if (i > 0 && !inOrder(list[i - 1], list[i])) throw new TypeError('not sorted by id');
      this.add(list[i]);
    }
  }

  /** Finds the names of an object's fields by following them one by one, in the order it has them. */
  #shapeOf(fields: Record<string, unknown>): Shape {
    let shape = this.#shapes;
    // Unlike Object.keys, this makes no list to throw away. Plain objects inherit no fields.
    for (const name in fields) shape = shape.with(name);
    if (!shape.known) {
      shape.known = true;
      shape.names = Object.keys(fields).sort();
      const mixer = new Mixer();
      for (const name of shape.names) mixer.#addText(name);
      shape.low = mixer.#a;
      shape.high = mixer.#b;
    }
    return shape;
  }

  #addText(text: string): void {
    this.#step(text.length, KIND.text);
    for (let i = 0; i < text.length; i++) this.#step(text.charCodeAt(i), KIND.text);
  }

  /** `low` is any 32 bits. `high` is the rest of a number, or its kind when it is no number. */
  #step(low: number, high: number): void {
    const a = Math.imul(this.#a ^ low, 0x9e3779b1);
    const b = Math.imul(this.#b ^ high ^ (a >>> 15), 0x85ebca77);
    this.#a = a ^ (b >>> 13);
    this.#b = b;
  }
}

/** The high half of a whole number stays between -2^21 and 2^21, so these never look like one. */
const KIND = {
  null: 0x40000000,
  boolean: 0x41000000,
  text: 0x42000000,
  list: 0x43000000,
  object: 0x44000000,
} as const;

const hex = (half: number): string => (half >>> 0).toString(16).padStart(8, '0');
