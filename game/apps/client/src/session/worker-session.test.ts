import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import type { DummyCommand, PlayerCommand, System, World, WorldSettings } from '@alive/sim';
import {
  createScout,
  createSettlement,
  createWorld,
  DailyFingerprint,
  fx,
  hashWorld,
  loadWorld,
  playRecording,
  readRecording,
  replayDifference,
  SaveError,
  saveWorld,
  startGame,
  step,
  SYSTEMS,
  updateSight,
} from '@alive/sim';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HostOptions } from './game-host.ts';
import type { DayCode } from './messages.ts';
import type { ViewChanges } from './player-view.ts';
import { viewWorld } from './player-view.ts';
import { TestClock, testThread } from './test-thread.ts';
import type { Page } from './worker-session.ts';
import { WorkerSession } from './worker-session.ts';

const data = loadGameData(gameData);
const settings = { seed: 33, civilisations: 3, size: 'small' } as const;

function start(chosen: WorldSettings): World {
  const world = createWorld(chosen, data);
  world.starts.forEach((region, civ) => {
    world.settlements.push(createSettlement(civ, civ, region));
    world.movers.push(createScout(civ, civ, region));
  });
  updateSight(world, data);
  return world;
}
const thread = (options: { [Key in keyof HostOptions]?: HostOptions[Key] | undefined } = {}) => {
  const clock = new TestClock();
  return { clock, thread: testThread({ data, clock, start, ...options }) };
};
/** The same world, played directly. */
const direct = (): World => start(settings);
const command = (slot: number, amount: number): DummyCommand => ({
  type: 'Dummy',
  slot,
  amount: fx(amount),
});

describe('a world that runs beside the screen', () => {
  it('ends exactly like the same world played directly, with the same commands', async () => {
    const { clock, thread: beside } = thread();
    const session = await WorkerSession.start(settings, { thread: beside });
    const world = direct();
    const print = new DailyFingerprint(world);
    const codes: DayCode[] = [];
    const heard: DayCode[] = [];
    session.subscribe(() => {
      const { dayCode } = session.getState();
      if (dayCode && dayCode !== heard.at(-1)) heard.push(dayCode);
    });
    for (let i = 0; i < 200; i++) {
      const commands = i % 7 === 0 ? [command(i % 5, 3), command((i + 1) % 4, -i)] : [];
      for (const one of commands) session.send(one);
      clock.pass(100);
      step(world, data, commands);
      const code = print.afterStep(world);
      if (code !== undefined) codes.push({ day: world.tick / 20, code });
    }
    expect(session.getState().tick).toBe(200);
    expect(heard).toHaveLength(10);
    expect(heard).toEqual(codes);
    const saved = await session.save();
    expect(await loadWorld(saved, data)).toEqual(world);
    expect(session.getState()).toMatchObject(viewWorld(world, 0, data));
  });

  it('gives the same world at any speed, with pauses', async () => {
    const { clock, thread: beside } = thread();
    const session = await WorkerSession.start(settings, { thread: beside, speed: 2 });
    clock.pass(1500);
    session.send({ type: 'SetSpeed', speed: 0 });
    expect(session.getState()).toMatchObject({ tick: 30, speed: 0 });
    clock.pass(9000);
    expect(session.getState().tick).toBe(30);
    session.send({ type: 'SetSpeed', speed: 1 });
    clock.pass(1000);
    expect(session.getState()).toMatchObject({ tick: 40, speed: 1 });
    const world = direct();
    while (world.tick < 40) step(world, data);
    expect(hashWorld(await loadWorld(await session.save(), data))).toBe(hashWorld(world));
  });

  it('carries a command out at once while it is paused, so that a save holds it', async () => {
    const session = await WorkerSession.start(settings, { ...thread(), speed: 0 });
    session.send(command(2, 7));
    const saved = await loadWorld(await session.save(), data);
    const world = direct();
    expect(saved.dummy[2]).toBe((world.dummy[2] ?? 0) + fx(7));
    // And it is the world that a tick with the command would have made.
    step(saved, data);
    step(world, data, [command(2, 7)]);
    expect(hashWorld(saved)).toBe(hashWorld(world));
  });

  it('sends less than a hundredth of the world on a usual tick', async () => {
    const { clock, thread: beside } = thread();
    const session = await WorkerSession.start(settings, { thread: beside });
    clock.pass(4000);
    const size = (message: unknown): number => JSON.stringify(message).length;
    const [first, ...changes] = beside.sent;
    expect(changes).toHaveLength(40);
    const usual = changes.map(size).sort((a, b) => a - b)[20] ?? Infinity;
    expect(usual * 100).toBeLessThan(size(first));
    expect(session.getState().regions.length).toBe(direct().regions.length);
  });

  it('keeps the parts that did not change, and tells listeners what did', async () => {
    const { clock, thread: beside } = thread();
    const session = await WorkerSession.start(settings, { thread: beside });
    const heard: ViewChanges[] = [];
    const stop = session.subscribe((changes) => heard.push(changes));
    clock.pass(100);
    const before = session.getState();
    expect(session.getState()).toBe(before);
    clock.pass(100);
    const after = session.getState();
    expect(after).not.toBe(before);
    expect(after.regions).toBe(before.regions);
    expect(after.civilisation).toBe(before.civilisation);
    expect(heard.map(({ tick }) => tick)).toEqual([1, 2]);
    stop();
    clock.pass(100);
    expect(heard).toHaveLength(2);
  });

  it('ignores a speed that does not exist', async () => {
    const { clock, thread: beside } = thread();
    const session = await WorkerSession.start(settings, { thread: beside });
    session.send({ type: 'SetSpeed', speed: 50 } as unknown as PlayerCommand);
    clock.pass(1000);
    expect(session.getState()).toMatchObject({ tick: 10, speed: 1 });
  });
});

describe('while the page is out of sight', () => {
  /** A page that can be hidden, as when another browser tab is shown. */
  function testPage(hidden = false) {
    const events = new EventTarget();
    const page = {
      hidden,
      addEventListener: events.addEventListener.bind(events),
      removeEventListener: events.removeEventListener.bind(events),
    } as Page & { hidden: boolean };
    const hide = (now: boolean): void => {
      page.hidden = now;
      events.dispatchEvent(new Event('visibilitychange'));
    };
    return { page, hide };
  }

  it('stands still, keeps its speed, and goes on by itself', async () => {
    const { clock, thread: beside } = thread();
    const { page, hide } = testPage();
    const session = await WorkerSession.start(settings, { thread: beside, page, speed: 2 });
    clock.pass(500);
    hide(true);
    clock.pass(60_000);
    expect(session.getState()).toMatchObject({ tick: 10, speed: 2 });
    hide(false);
    clock.pass(500);
    expect(session.getState()).toMatchObject({ tick: 20, speed: 2 });
  });

  it('stays paused afterwards when the player had paused it', async () => {
    const { clock, thread: beside } = thread();
    const { page, hide } = testPage();
    const session = await WorkerSession.start(settings, { thread: beside, page });
    session.send({ type: 'SetSpeed', speed: 0 });
    hide(true);
    hide(false);
    clock.pass(1000);
    expect(session.getState()).toMatchObject({ tick: 0, speed: 0 });
  });

  it('does not begin until it is seen, and a speed set meanwhile counts then', async () => {
    const { clock, thread: beside } = thread();
    const { page, hide } = testPage(true);
    const session = await WorkerSession.start(settings, { thread: beside, page });
    session.send({ type: 'SetSpeed', speed: 2 });
    clock.pass(1000);
    expect(session.getState()).toMatchObject({ tick: 0, speed: 2 });
    hide(false);
    clock.pass(1000);
    expect(session.getState().tick).toBe(20);
  });

  it('is no longer watched after the session is closed', async () => {
    const { thread: beside } = thread();
    const { page, hide } = testPage();
    const session = await WorkerSession.start(settings, { thread: beside, page });
    const post = vi.spyOn(beside, 'postMessage');
    session.close();
    hide(true);
    expect(post).not.toHaveBeenCalled();
  });
});

describe('saving and loading beside the screen', () => {
  it('goes on from a save as if it had never stopped', async () => {
    const one = thread();
    const first = await WorkerSession.start(settings, one);
    one.clock.pass(3300);
    const file = await first.save();
    one.clock.pass(4700);
    const two = thread();
    const second = await WorkerSession.load(file, two);
    expect(second.getState().tick).toBe(33);
    two.clock.pass(4700);
    expect(await second.save()).toEqual(await first.save());
    // Day 2 was joined in the middle, so it has no code. Day 4 has the same one.
    expect(second.getState().dayCode).toEqual(first.getState().dayCode);
    expect(second.getState().dayCode?.day).toBe(4);
  });

  it('saves the moment of the request, while the game goes on', async () => {
    const { clock, thread: beside } = thread();
    const session = await WorkerSession.start(settings, { thread: beside });
    clock.pass(500);
    const [early, late] = [session.save(), (clock.pass(500), session.save())];
    expect((await loadWorld(await early, data)).tick).toBe(5);
    expect((await loadWorld(await late, data)).tick).toBe(10);
  });

  it('says why a file cannot be used, with the same error as the simulation', async () => {
    const { thread: beside } = thread();
    const refused = WorkerSession.load(new Uint8Array([1, 2, 3]), { thread: beside });
    const error: unknown = await refused.catch((problem: unknown) => problem);
    expect(error).toBeInstanceOf(SaveError);
    expect(error).toMatchObject({ problem: 'not a save' });
    expect((error as Error).message).toBe(new SaveError('not a save').message);
    expect(beside.ended).toBe(true);
  });

  it('says which version made a save that is too old', async () => {
    const { thread: beside } = thread();
    const answer = WorkerSession.load(new Uint8Array(), { thread: beside });
    beside.onmessage?.call(
      beside as unknown as Worker,
      {
        data: {
          type: 'refused',
          reason: { message: '', save: { problem: 'older version', madeBy: '0.1.0' } },
        },
      } as MessageEvent,
    );
    await expect(answer).rejects.toThrow('older version of the game, 0.1.0');
  });
});

describe('the recording of a game', () => {
  /** As the real game: the first camps, and the usual rules. */
  const real = () => thread({ start: undefined });

  it('plays out exactly like the game, with commands at any speed and in pauses', async () => {
    const { clock, thread: beside } = real();
    const name = 'São João 🏛';
    const session = await WorkerSession.start(
      { ...settings, openings: [{ name, focus: { trade: 'high' } }] },
      { thread: beside },
    );
    session.send({ type: 'SetFocus', area: 'expansion', level: 'high' });
    clock.pass(3300);
    session.send({ type: 'SetSpeed', speed: 0 });
    // The third High is refused, and one area is set twice in the same moment.
    session.send({ type: 'SetFocus', area: 'culture', level: 'high' });
    session.send({ type: 'SetWayOfLife', area: 'food', choice: 0 });
    session.send({ type: 'SetWayOfLife', area: 'food', choice: 2 });
    session.send({ type: 'SetSpeed', speed: 2 });
    clock.pass(2350);
    session.send(command(1, 5));
    const [file, saved] = [await session.recording(), await session.save()];

    const game = readRecording(file, data);
    expect(game.commands.map(({ tick }) => tick)).toEqual([0, 33, 33, 33, 80]);
    expect(game).toMatchObject({ ticks: 80, settings: { openings: [{ name }] } });
    expect(game.days).toHaveLength(4);
    expect(game.final).toBe(hashWorld(await loadWorld(saved, data)));
    expect(playRecording(game, data)).toEqual(game);

    // Asking for it does not change the game, which can be recorded again later.
    clock.pass(1000);
    const later = readRecording(await session.recording(), data);
    expect(later.ticks).toBe(100);
    expect(playRecording(later, data)).toEqual(later);
  });

  it('is still there after a fault in the rules, and meets it again', async () => {
    const faulty: System = {
      name: 'faulty',
      every: 'tick',
      run(world) {
        const high = world.civilisations[0]?.focus.trade === 'high';
        if (high && world.tick === 47) throw new Error('a broken rule');
      },
    };
    const systems = [...SYSTEMS, faulty];
    const { clock, thread: beside } = thread({ start: undefined, systems });
    const session = await WorkerSession.start(settings, { thread: beside });
    clock.pass(1000);
    session.send({ type: 'SetFocus', area: 'trade', level: 'high' });
    clock.pass(9000);
    expect(session.getState().stopped).toBe('a broken rule');
    const game = readRecording(await session.recording(), data);
    expect(game).toMatchObject({ ticks: 47, fault: 'a broken rule' });
    expect(game).not.toHaveProperty('final');
    expect(playRecording(game, data, { systems })).toEqual(game);
    expect(replayDifference(game, playRecording(game, data))).toContain('did not happen again');
  });

  it('goes on in a loaded game, saved at any moment of a day, as if it had never stopped', async () => {
    const whole = real();
    const first = await WorkerSession.start(settings, whole);
    let part = real();
    let second = await WorkerSession.start(settings, part);
    for (const ms of [700, 1300, 2100, 1900, 100]) {
      for (const session of [first, second]) session.send(command(1, ms));
      whole.clock.pass(ms);
      part.clock.pass(ms);
      const file = await second.save({ note: ms });
      second.close();
      part = real();
      second = await WorkerSession.load(file, { thread: part.thread });
      expect(second.kept).toEqual({ note: ms });
    }
    const recording = readRecording(await second.recording(), data);
    expect(recording).toEqual(readRecording(await first.recording(), data));
    expect(recording.days).toHaveLength(3);
    expect(playRecording(recording, data)).toEqual(recording);
  });

  it('does not exist for a save without one, which goes on all the same', async () => {
    const two = real();
    const second = await WorkerSession.load(await saveWorld(startGame(settings, data), data), two);
    expect(second.kept).toBeUndefined();
    await expect(second.recording()).rejects.toThrow('holds no recording');
    two.clock.pass(500);
    expect(second.getState().tick).toBe(5);
    second.close();
    await expect(second.recording()).rejects.toThrow('closed');
  });
});

describe('when something goes wrong beside the screen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('says why settings are not allowed', async () => {
    const { thread: beside } = thread();
    const start = WorkerSession.start({ ...settings, civilisations: 0 }, { thread: beside });
    await expect(start).rejects.toThrow('at least one civilisation');
    expect(beside.ended).toBe(true);
  });

  it('stops after a fault in the rules, and says so', async () => {
    const faulty: System = {
      name: 'faulty',
      every: 'tick',
      run(world) {
        if (world.tick === 4) throw new Error('a broken rule');
      },
    };
    const { clock, thread: beside } = thread({ systems: [...SYSTEMS, faulty] });
    const session = await WorkerSession.start(settings, { thread: beside });
    let calls = 0;
    session.subscribe(() => (calls += 1));
    clock.pass(2000);
    expect(session.getState()).toMatchObject({ tick: 4, speed: 0, stopped: 'a broken rule' });
    expect(calls).toBe(5);
    expect(beside.ended).toBe(true);
    await expect(session.save()).rejects.toThrow('a broken rule');
  });

  it('says so when the thread itself breaks, before or after the start', async () => {
    const { thread: beside } = thread();
    const fail = (message: string): void =>
      void beside.onerror?.call(beside as unknown as Worker, { message } as ErrorEvent);
    beside.postMessage = () => undefined;
    const start = WorkerSession.start(settings, { thread: beside });
    fail('');
    await expect(start).rejects.toThrow('could not be started');

    const { thread: other } = thread();
    const session = await WorkerSession.start(settings, { thread: other });
    other.onerror?.call(other as unknown as Worker, { message: 'out of memory' } as ErrorEvent);
    expect(session.getState().stopped).toBe('out of memory');
  });

  it('ends its thread when it is closed, and a save on the way fails', async () => {
    const { clock, thread: beside } = thread();
    const session = await WorkerSession.start(settings, { thread: beside });
    const save = session.save();
    session.close();
    await expect(save).rejects.toThrow('closed');
    await expect(session.save()).rejects.toThrow('closed');
    const sent = beside.sent.length;
    session.send(command(0, 1));
    clock.pass(1000);
    expect(beside.sent).toHaveLength(sent);
    expect(session.getState().stopped).toBeUndefined();
  });

  it('starts a thread of its own when none is given', async () => {
    const made: unknown[] = [];
    vi.stubGlobal(
      'Worker',
      class {
        onmessage: Worker['onmessage'] = null;
        constructor(url: URL, options: WorkerOptions) {
          made.push(url.pathname.split('/').at(-1), options.type);
        }
        postMessage(): void {
          const view = viewWorld(direct(), 0, data);
          const message = { data: { type: 'ready', view, speed: 1 } } as MessageEvent;
          this.onmessage?.call(this as unknown as Worker, message);
        }
      },
    );
    const session = await WorkerSession.start(settings);
    expect(session.getState().tick).toBe(0);
    expect(made).toEqual(['worker.ts', 'module']);
  });
});
