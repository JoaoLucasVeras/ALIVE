import type {
  DummyCommand,
  LearningOutlook,
  PlayerCommand,
  SaveProblem,
  Speed,
  WorldSettings,
} from '@alive/sim';
import type { PlayerView, ViewChanges } from './player-view.ts';

/** What the screen may command. The thread adds which people it is for. */
export type ScreenCommand = PlayerCommand | DummyCommand;

/** What the screen asks of the thread that runs the world. The first message starts or loads one. */
export type ToWorker =
  | { type: 'start'; settings: WorldSettings; speed: Speed }
  | { type: 'load'; file: Uint8Array; speed: Speed }
  /** Speed and pause are the command `SetSpeed`. */
  | { type: 'command'; command: ScreenCommand }
  /** Whether the page is out of sight. Meanwhile the world stands still, and keeps its speed. */
  | { type: 'hidden'; hidden: boolean }
  /** `request` comes back with the answer. */
  /** `screen` is plain data that the screen wants to have again when the save is loaded. */
  | { type: 'save'; request: number; screen?: unknown }
  /** Asks for the recording of the game up to now. It comes back as `saved` too. */
  | { type: 'record'; request: number };

/** What the thread that runs the world tells the screen. */
export type FromWorker =
  /** The world is there, and time begins to pass. Everything the player knows. */
  | { type: 'ready'; view: PlayerView; speed: Speed; learning?: LearningOutlook; screen?: unknown }
  /** The world could not be started or loaded. */
  | { type: 'refused'; reason: Reason }
  /** After every tick, and after a command that changed something. */
  | {
      type: 'changed';
      changes: ViewChanges;
      speed: Speed;
      dayCode?: DayCode;
      /** Only when it is another one than before. */
      learning?: LearningOutlook;
    }
  | { type: 'saved'; request: number; file: Uint8Array }
  | { type: 'not saved'; request: number; reason: Reason }
  /**
   * A fault in the simulation. The world is broken off in the middle of a tick, for good. The
   * recording plays the game up to the same fault.
   */
  | { type: 'stopped'; reason: Reason; recording?: Uint8Array };

/** An error as plain data, because an error loses its own fields on the way between threads. */
export interface Reason {
  message: string;
  /** Only for a save file that cannot be used. */
  save?: { problem: SaveProblem; madeBy: string };
}

/** The fingerprint of one whole day. Two computers that play the same game get the same ones. */
export interface DayCode {
  /** 1 is the first day of the game. */
  day: number;
  code: string;
}
