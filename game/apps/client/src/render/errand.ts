/** The four parts of going somewhere again and again: there, work, back, and rest. */
export type Leg = 0 | 1 | 2 | 3;
export type Times = readonly [there: number, work: number, back: number, rest: number];

/** Where somebody is in what they do over and over. Seconds pass, and the way can change meanwhile. */
export class Errand {
  #times: Times;
  #leg: Leg = 0;
  #gone = 0;

  /** Begins as if it had gone on for this many seconds already. */
  constructor(times: Times, since: number) {
    this.#times = times;
    this.pass(since % times.reduce((sum, each) => sum + each, 0));
  }

  get leg(): Leg {
    return this.#leg;
  }

  /** Seconds since this part began. */
  get gone(): number {
    return this.#gone;
  }

  /** How much of this part is done, from 0 to 1. */
  get share(): number {
    return Math.min(1, this.#gone / (this.#times[this.#leg] || 1));
  }

  pass(seconds: number): void {
    this.#gone += seconds;
    for (let i = 0; i < 4 && this.#gone >= this.#times[this.#leg]; i++) {
      this.#gone -= this.#times[this.#leg];
      this.#leg = ((this.#leg + 1) % 4) as Leg;
    }
  }

  /** Another way, which may take longer. Whoever was halfway is halfway still. */
  change(times: Times): void {
    const { share } = this;
    this.#times = times;
    this.#gone = share * times[this.#leg];
  }
}
