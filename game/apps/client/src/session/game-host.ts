import type { GameData } from '@alive/data';
import type {
  LearningOutlook,
  PrintSoFar,
  RecordedSoFar,
  ReplayOptions,
  Speed,
  World,
} from '@alive/sim';
import {
  applyCommands,
  DailyFingerprint,
  learningOutlook,
  loadSave,
  Recorder,
  SaveError,
  saveWorld,
  SPEEDS,
  startGame,
  step,
  SYSTEMS,
  TICKS_PER_DAY,
  writeRecording,
} from '@alive/sim';
import type { DayCode, FromWorker, Reason, ScreenCommand, ToWorker } from './messages.ts';
import type { Clock } from './pace.ts';
import { Pace } from './pace.ts';
import { sameData } from './same-data.ts';
import { ViewFeed } from './view-feed.ts';

/** In single player, the player leads the first people. */
const PLAYER = 0;

export interface HostOptions {
  data: GameData;
  clock: Clock;
  /** Sends a message to the screen. */
  post: (message: FromWorker) => void;
  /** Only for tests and reports: other rules, and another way to start than `startGame`. */
  systems?: ReplayOptions['systems'];
  start?: ReplayOptions['start'];
}

/** What a save holds beside the world. */
interface Beside {
  recorded?: RecordedSoFar;
  print?: PrintSoFar;
  /** What the screen asked to keep. */
  screen?: unknown;
}

interface Game {
  world: World;
  print: DailyFingerprint;
  feed: ViewFeed;
  learning: LearningFeed;
  /** Left out only for a save that says nothing of what came before it. */
  recorder?: Recorder;
}

/**
 * Runs one world for a screen. It lives in a thread of its own (`worker.ts`), but knows nothing of
 * threads, so tests can run it anywhere.
 */
export class GameHost {
  readonly #options: HostOptions;
  readonly #pace: Pace;
  /** The speed the player chose. */
  #speed: Speed = 0;
  /** Nobody can see the page now, so time stands still whatever the speed. */
  #hidden = false;
  #game: Game | undefined;

  constructor(options: HostOptions) {
    this.#options = options;
    this.#pace = new Pace(options.clock, () => this.#tick());
  }

  /** Answers one message. Everything that goes wrong is told to the screen. */
  async handle(message: ToWorker): Promise<void> {
    switch (message.type) {
      case 'start':
      case 'load':
        try {
          if (message.type === 'start') {
            const { data, start = startGame } = this.#options;
            const recorded = { settings: message.settings, commands: [], days: [] };
            this.#begin(start(message.settings, data), message.speed, { recorded });
          } else {
            const { world, beside } = await loadSave(message.file, this.#options.data);
            // The file has not been changed since `#save` wrote it.
            this.#begin(world, message.speed, (beside ?? {}) as Beside);
          }
        } catch (error) {
          this.#options.post({ type: 'refused', reason: reasonOf(error) });
        }
        return;
      case 'command':
        return this.#command(message.command);
      case 'hidden':
        this.#hidden = message.hidden;
        return this.#keepPace();
      case 'save':
        return this.#answer(message.request, (game) => this.#save(game, message.screen));
      case 'record':
        return this.#answer(message.request, (game) => this.#recording(game));
    }
  }

  #begin(world: World, speed: Speed, { recorded, print: sofar, screen }: Beside): void {
    const feed = new ViewFeed(world, PLAYER, this.#options.data);
    const print = new DailyFingerprint(world, sofar);
    const recorder = recorded && new Recorder(recorded.settings, recorded);
    const learning = new LearningFeed(this.#options.data);
    this.#game = { world, print, feed, learning, ...(recorder && { recorder }) };
    const ahead = learning.next(world);
    this.#options.post({
      type: 'ready',
      view: feed.told,
      speed,
      ...(ahead && { learning: ahead }),
      screen,
    });
    this.#speed = speed;
    this.#keepPace();
  }

  #keepPace(): void {
    this.#pace.speed = this.#game && !this.#hidden ? this.#speed : 0;
  }

  #tick(): void {
    const { data, systems = SYSTEMS } = this.#options;
    this.#guard(({ world, print, recorder }) => {
      step(world, data, [], systems);
      const code = print.afterStep(world);
      if (code !== undefined) recorder?.day(code);
      this.#tell(code === undefined ? undefined : { day: world.tick / TICKS_PER_DAY, code });
    });
  }

  /**
   * Carries a command out at once, also while the game is paused, so the player sees it and a save
   * holds it. The world is the same as if the next tick had been given the command.
   */
  #command(command: ScreenCommand): void {
    if (command.type === 'SetSpeed') {
      if (!this.#game || !SPEEDS.includes(command.speed)) return;
      this.#speed = command.speed;
      this.#keepPace();
      this.#tell();
    } else {
      this.#guard(({ world, recorder }) => {
        const given = command.type === 'Dummy' ? command : { ...command, civ: PLAYER };
        recorder?.command(world, given);
        applyCommands(world, [given]);
        this.#tell();
      });
    }
  }

  async #answer(
    request: number,
    make: (game: Game) => Uint8Array | Promise<Uint8Array>,
  ): Promise<void> {
    const { post } = this.#options;
    try {
      if (!this.#game) throw new Error('There is no world to save.');
      // The world is read before this waits for anything, so ticks that follow are not in the file.
      const file = await make(this.#game);
      post({ type: 'saved', request, file });
    } catch (error) {
      post({ type: 'not saved', request, reason: reasonOf(error) });
    }
  }

  #save({ world, print, recorder }: Game, screen: unknown): Promise<Uint8Array> {
    const beside: Beside = {
      ...(recorder && { recorded: recorder.sofar }),
      ...(print.sofar && { print: print.sofar }),
      ...(screen !== undefined && { screen }),
    };
    return saveWorld(world, this.#options.data, beside);
  }

  #recording({ world, recorder }: Game, fault?: string): Uint8Array {
    if (!recorder) throw new Error('The save this game was loaded from holds no recording.');
    return writeRecording(recorder.upTo(world, fault), this.#options.data);
  }

  /** Changes the world. After a fault it is only half changed, so the game ends there. */
  #guard(change: (game: Game) => void): void {
    const game = this.#game;
    if (!game) return;
    try {
      change(game);
    } catch (error) {
      this.#game = undefined;
      this.#keepPace();
      const reason = reasonOf(error);
      const recording = game.recorder && this.#recording(game, reason.message);
      this.#options.post({ type: 'stopped', reason, ...(recording && { recording }) });
    }
  }

  /** Tells the screen what changed since the last time. */
  #tell(dayCode?: DayCode): void {
    if (!this.#game) return;
    const { feed, learning, world } = this.#game;
    const ahead = learning.next(world);
    const changes = feed.next(world) ?? { tick: world.tick };
    this.#options.post({
      type: 'changed',
      changes,
      speed: this.#speed,
      ...(dayCode && { dayCode }),
      ...(ahead && { learning: ahead }),
    });
  }
}

/** Works out what the people would learn, once a day and when they turn to something else. */
class LearningFeed {
  readonly #data: GameData;
  #told: LearningOutlook | undefined;
  #for: unknown;

  constructor(data: GameData) {
    this.#data = data;
  }

  /** The outlook when it is another one than before. */
  next(world: World): LearningOutlook | undefined {
    const people = world.civilisations[PLAYER];
    const { technology, next } = people?.research ?? {};
    const now = [Math.floor(world.tick / TICKS_PER_DAY), technology, next, people?.technologies];
    if (sameData(this.#for, now)) return undefined;
    this.#for = structuredClone(now);
    const outlook = learningOutlook(world, PLAYER, this.#data);
    if (!outlook || sameData(this.#told, outlook)) return undefined;
    this.#told = outlook;
    return outlook;
  }
}

function reasonOf(error: unknown): Reason {
  const message = error instanceof Error ? error.message : String(error);
  if (!(error instanceof SaveError)) return { message };
  return { message, save: { problem: error.problem, madeBy: error.madeBy } };
}
