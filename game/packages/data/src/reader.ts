import type { Fx } from './fx.ts';
import { fx } from './fx.ts';

/** Lists everything wrong with the data, each with the place it is in. */
export class GameDataError extends Error {
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super(`The game data has ${problems.length} problem(s):\n- ${problems.join('\n- ')}`);
    this.name = 'GameDataError';
    this.problems = problems;
  }
}

/**
 * Reads one value of unknown data. A wrong value is noted in `problems` and replaced by an empty
 * one, so a single run finds every problem instead of only the first.
 */
export class Reader {
  readonly value: unknown;
  readonly path: string;
  readonly problems: string[];

  constructor(value: unknown, path: string, problems: string[]) {
    this.value = value;
    this.path = path;
    this.problems = problems;
  }

  problem(message: string): void {
    this.problems.push(`${this.path || 'the file'} ${message}`);
  }

  field(name: string): Reader {
    const path = this.path ? `${this.path}.${name}` : name;
    const { value } = this;
    const isObject = typeof value === 'object' && value !== null && !Array.isArray(value);
    const found = isObject && Object.hasOwn(value, name) ? Reflect.get(value, name) : undefined;
    return new Reader(found, path, this.problems);
  }

  /** The rows of a list. A row with an id is named by it, so a message is easy to follow. */
  list(): Reader[] {
    if (!Array.isArray(this.value)) {
      this.problem('is not a list');
      return [];
    }
    return Array.from(this.value, (row: unknown, index) => {
      const id = new Reader(row, '', []).field('id').value;
      const name = typeof id === 'string' && id ? id : index;
      return new Reader(row, `${this.path}[${name}]`, this.problems);
    });
  }

  text(): string {
    if (typeof this.value === 'string' && this.value) return this.value;
    this.problem('is not text');
    return '';
  }

  flag(): boolean {
    if (typeof this.value !== 'boolean') this.problem('is not true or false');
    return this.value === true;
  }

  /** A whole count, 0 or more. */
  whole(): number {
    if (Number.isSafeInteger(this.value) && (this.value as number) >= 0)
      return this.value as number;
    this.problem(`is not a whole number of 0 or more: ${JSON.stringify(this.value)}`);
    return 0;
  }

  /** An amount of 0 or more, as fixed point. */
  amount(): Fx {
    if (typeof this.value !== 'number' || !(this.value >= 0)) {
      this.problem(`is not a number of 0 or more: ${JSON.stringify(this.value)}`);
      return fx(0);
    }
    try {
      return fx(this.value);
    } catch {
      this.problem(`has more than three decimals or is too large: ${this.value}`);
      return fx(0);
    }
  }

  /** An amount above 0, as fixed point. */
  positive(): Fx {
    const amount = this.amount();
    if (this.value === 0) this.problem('must be more than 0');
    return amount;
  }

  oneOf<T extends string>(choices: readonly T[]): T {
    const found = choices.find((choice) => choice === this.value);
    if (found === undefined) {
      this.problem(`is ${JSON.stringify(this.value)}, not one of: ${choices.join(', ')}`);
    }
    return found ?? (choices[0] as T);
  }

  /** The id of a row somewhere else in the data. */
  ref(ids: ReadonlySet<string>, what: string): string {
    const id = this.text();
    if (id && !ids.has(id)) this.problem(`names ${what} that does not exist: "${id}"`);
    return id;
  }

  /** For a value that may be null. It must be written as null, not left out. */
  orNull<T>(read: (value: Reader) => T): T | null {
    return this.value === null ? null : read(this);
  }
}
