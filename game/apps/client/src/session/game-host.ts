import type { GameData } from '@alive/data';
import type { Speed, System, World } from '@alive/sim';
import {
  applyCommands,
  createWorld,
  DailyFingerprint,
  loadWorld,
  placeFirstCamps,
  SaveError,
  saveWorld,
  SPEEDS,
  step,
  SYSTEMS,
  TICKS_PER_DAY,
} from '@alive/sim';
import type { DayCode, FromWorker, Reason, ScreenCommand, ToWorker } from './messages.ts';
import type { Clock } from './pace.ts';
import { Pace } from './pace.ts';
import { ViewFeed } from './view-feed.ts';

/** In single player, the player leads the first people. */
const PLAYER = 0;

export interface HostOptions {
  data: GameData;
  clock: Clock;
  /** Sends a message to the screen. */
  post: (message: FromWorker) => void;
  /** Only for tests: other rules, and something else in a new world than the first camps. */
  systems?: readonly System[];
  prepare?: (world: World) => void;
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
  #game: { world: World; print: DailyFingerprint; feed: ViewFeed } | undefined;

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
          this.#begin(await this.#world(message), message.speed);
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
        return this.#save(message.request);
    }
  }

  async #world(message: ToWorker & { type: 'start' | 'load' }): Promise<World> {
    const { data, prepare } = this.#options;
    if (message.type === 'load') return loadWorld(message.file, data);
    const world = createWorld(message.settings, data);
    if (prepare) prepare(world);
    else placeFirstCamps(world, data);
    return world;
  }

  #begin(world: World, speed: Speed): void {
    const feed = new ViewFeed(world, PLAYER, this.#options.data);
    this.#game = { world, print: new DailyFingerprint(world), feed };
    this.#options.post({ type: 'ready', view: feed.told, speed });
    this.#speed = speed;
    this.#keepPace();
  }

  #keepPace(): void {
    this.#pace.speed = this.#game && !this.#hidden ? this.#speed : 0;
  }

  #tick(): void {
    const { data, systems = SYSTEMS } = this.#options;
    this.#guard((world, print) => {
      step(world, data, [], systems);
      const code = print.afterStep(world);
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
      this.#guard((world) => {
        applyCommands(world, [command.type === 'Dummy' ? command : { ...command, civ: PLAYER }]);
        this.#tell();
      });
    }
  }

  async #save(request: number): Promise<void> {
    const { post, data } = this.#options;
    try {
      if (!this.#game) throw new Error('There is no world to save.');
      // The world is read before this waits for anything, so ticks that follow are not in the file.
      const file = await saveWorld(this.#game.world, data);
      post({ type: 'saved', request, file });
    } catch (error) {
      post({ type: 'not saved', request, reason: reasonOf(error) });
    }
  }

  /** Changes the world. After a fault it is only half changed, so the game ends there. */
  #guard(change: (world: World, print: DailyFingerprint) => void): void {
    if (!this.#game) return;
    try {
      change(this.#game.world, this.#game.print);
    } catch (error) {
      this.#game = undefined;
      this.#keepPace();
      this.#options.post({ type: 'stopped', reason: reasonOf(error) });
    }
  }

  /** Tells the screen what changed since the last time. */
  #tell(dayCode?: DayCode): void {
    if (!this.#game) return;
    const { feed, world } = this.#game;
    const changes = feed.next(world) ?? { tick: world.tick };
    this.#options.post({
      type: 'changed',
      changes,
      speed: this.#speed,
      ...(dayCode && { dayCode }),
    });
  }
}

function reasonOf(error: unknown): Reason {
  const message = error instanceof Error ? error.message : String(error);
  if (!(error instanceof SaveError)) return { message };
  return { message, save: { problem: error.problem, madeBy: error.madeBy } };
}
