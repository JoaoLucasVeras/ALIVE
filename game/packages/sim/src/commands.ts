import type { Fx } from './fx.ts';

/** Changes one of the dummy system's numbers. Exists only to test the tick loop. */
export interface DummyCommand {
  type: 'Dummy';
  slot: number;
  amount: Fx;
}

/** Everything that can change the world from outside. Task C03 adds the real commands. */
export type Command = DummyCommand;
