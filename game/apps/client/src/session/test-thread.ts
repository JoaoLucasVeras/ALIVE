import type { HostOptions } from './game-host.ts';
import { GameHost } from './game-host.ts';
import type { FromWorker, ToWorker } from './messages.ts';
import type { Clock } from './pace.ts';
import type { Thread } from './worker-session.ts';

/**
 * Only for tests: a host that looks like a thread, but runs where it is made. Messages are copied,
 * as they are between real threads.
 */
export function testThread(
  options: Omit<HostOptions, 'post'>,
): Thread & { sent: FromWorker[]; ended: boolean } {
  const host = new GameHost({
    ...options,
    // A real thread that has ended does nothing more.
    clock: {
      now: () => options.clock.now(),
      after: (ms, call) => options.clock.after(ms, () => void (thread.ended || call())),
    },
    post(message) {
      if (thread.ended) return;
      const data = structuredClone(message);
      thread.sent.push(data);
      thread.onmessage?.call(thread as unknown as Worker, { data } as MessageEvent<FromWorker>);
    },
  });
  const thread: ReturnType<typeof testThread> = {
    sent: [],
    ended: false,
    onmessage: null,
    onerror: null,
    postMessage(message: ToWorker) {
      if (!thread.ended) void host.handle(structuredClone(message));
    },
    terminate: () => void (thread.ended = true),
  };
  return thread;
}

/** A clock that only moves when it is told to. */
export class TestClock implements Clock {
  #now = 0;
  #calls: { at: number; call: () => void }[] = [];

  now = (): number => this.#now;

  after = (ms: number, call: () => void): (() => void) => {
    const entry = { at: this.#now + ms, call };
    this.#calls.push(entry);
    return () => void (this.#calls = this.#calls.filter((other) => other !== entry));
  };

  /** Lets time pass, and makes every call that comes up on the way. */
  pass(ms: number): void {
    const end = this.#now + ms;
    for (;;) {
      const [next] = this.#calls.filter(({ at }) => at <= end).sort((a, b) => a.at - b.at);
      if (!next) break;
      this.#calls = this.#calls.filter((other) => other !== next);
      this.#now = Math.max(this.#now, next.at);
      next.call();
    }
    this.#now = Math.max(this.#now, end);
  }

  /** The computer sleeps, or is busy with something else: time passes and nothing is called. */
  lose(ms: number): void {
    this.#now += ms;
  }
}
