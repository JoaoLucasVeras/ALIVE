import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { playRecording, readRecording } from '@alive/sim';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KeptScreen } from './game-keeper.ts';
import { GameKeeper } from './game-keeper.ts';
import { LeftBehind } from './left-behind.ts';
import { LiveSession } from './live-session.ts';
import { SaveShelf } from './save-shelf.ts';
import { memoryStore, NO_ROOM, NOT_ALLOWED } from './save-store.ts';
import { TestClock, testThread } from './test-thread.ts';
import { WorkerSession } from './worker-session.ts';

const data = loadGameData(gameData);
const settings = { seed: 7, civilisations: 1, size: 'small' } as const;
const MINUTE = 60_000;
// Minutes of play take seconds, and on the Windows computers of GitHub up to half a minute.
vi.setConfig({ testTimeout: 60_000 });

/** A page that can be hidden and closed. */
function testPage() {
  const page = Object.assign(new EventTarget(), { hidden: false });
  return {
    page: page as unknown as Document & { hidden: boolean },
    hide(hidden: boolean) {
      page.hidden = hidden;
      page.dispatchEvent(new Event('visibilitychange'));
    },
    close: () => page.dispatchEvent(new Event('pagehide')),
  };
}
/** The browser's small storage, without a browser. */
function testPlace(room = Infinity): Storage {
  const held = new Map<string, string>();
  return {
    get length() {
      return held.size;
    },
    key: (i: number) => [...held.keys()][i] ?? null,
    getItem: (key: string) => held.get(key) ?? null,
    setItem(key: string, value: string) {
      if (value.length > room) throw new Error('full');
      held.set(key, value);
    },
    removeItem: (key: string) => void held.delete(key),
    clear: () => held.clear(),
  };
}

async function play(from?: Uint8Array, options: { room?: number } = {}) {
  const [clock, store, place, screen] = [
    new TestClock(),
    memoryStore(),
    testPlace(options.room),
    testPage(),
  ];
  const thread = testThread({ data, clock });
  const world = from
    ? await WorkerSession.load(from, { thread })
    : await WorkerSession.start(settings, { thread });
  const kept = world.kept as KeptScreen | undefined;
  const session = new LiveSession(world, kept?.panels);
  const left = new LeftBehind(place);
  const shelf = await SaveShelf.open(store, left);
  const { page } = screen;
  const keeper = new GameKeeper({ ...{ world, session, shelf, left, kept, page }, frame: page });
  /** Lets time pass in the world and for the keeper, a second at a time. */
  const pass = async (ms: number): Promise<void> => {
    for (let done = 0; done < ms; done += 1000) {
      clock.pass(1000);
      await vi.advanceTimersByTimeAsync(1000);
    }
    await settle();
  };
  return { world, session, shelf, left, keeper, pass, store, place, screen };
}
/** Packing a file takes a moment that no clock counts. */
const settle = (): Promise<void> => new Promise((done) => realTimeout(done, 60));
const realTimeout = setTimeout;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a loaded game is exactly where it was', () => {
  it('with its messages, trends and recording, and goes on the same', async () => {
    const whole = await play();
    await whole.pass(95_300);
    whole.session.send({ type: 'SetWayOfLife', area: 'food', choice: 0 });
    await whole.pass(2000);
    whole.session.send({ type: 'SetSpeed', speed: 0 });
    await whole.keeper.save('Test');
    const [save] = whole.shelf.list;
    expect(save).toMatchObject({ name: 'Test', people: 'Ashvale', tick: 980, version: '0.4.0' });

    const loaded = await play(await whole.shelf.file(save?.id ?? 0));
    loaded.session.send({ type: 'SetSpeed', speed: 0 });
    expect(whole.session.getState().messages.length).toBeGreaterThan(1);
    expect(loaded.session.getState()).toEqual(whole.session.getState());
    for (const game of [whole, loaded]) {
      game.session.send({ type: 'SetSpeed', speed: 1 });
      await game.pass(70_000);
    }
    expect(loaded.session.getState()).toEqual(whole.session.getState());
    expect(loaded.session.kept).toEqual(whole.session.kept);

    const recording = readRecording(await loaded.keeper.recording(), data);
    expect(recording).toEqual(readRecording(await whole.keeper.recording(), data));
    expect(playRecording(recording, data)).toEqual(recording);
  });

  it('at the speed it had, although it is held still while it is saved', async () => {
    const { keeper, session, shelf } = await play();
    session.send({ type: 'SetSpeed', speed: 2 });
    keeper.view = () => ({ x: 1, y: 2, zoom: 1.5 });
    keeper.hold();
    keeper.hold();
    expect(session.getState().speed).toBe(0);
    await keeper.save('Held');
    keeper.goOn();
    expect(session.getState().speed).toBe(2);
    const file = await shelf.file(shelf.list[0]?.id ?? 0);
    const kept = (
      await WorkerSession.load(file, { thread: testThread({ data, clock: new TestClock() }) })
    ).kept as KeptScreen;
    expect(kept).toMatchObject({ speed: 2, view: { x: 1, y: 2, zoom: 1.5 }, game: keeper.game });
  });
});

describe('a game saves by itself', () => {
  it('after every five minutes of play, and pauses do not count', async () => {
    const { session, shelf, pass } = await play();
    await pass(4 * MINUTE);
    session.send({ type: 'SetSpeed', speed: 0 });
    await pass(10 * MINUTE);
    expect(shelf.list).toEqual([]);
    session.send({ type: 'SetSpeed', speed: 1 });
    await pass(MINUTE + 2000);
    expect(shelf.list).toHaveLength(1);
    await pass(16 * MINUTE);
    expect(shelf.list).toHaveLength(3);
    expect(shelf.list.every(({ name }) => name === undefined)).toBe(true);
  });

  it('when the page is left, but not twice for the same moment', async () => {
    const { shelf, pass, screen, keeper } = await play();
    screen.hide(true);
    await settle();
    expect(shelf.list).toEqual([]);
    screen.hide(false);
    await pass(3000);
    for (const hidden of [true, false, true, false]) {
      screen.hide(hidden);
      await settle();
    }
    expect(shelf.list).toHaveLength(1);
    expect(shelf.list[0]).toMatchObject({ leaving: true, tick: 30 });
    expect(keeper.last).toBe(shelf.list[0]);
  });

  it('when the page is closed, and the next page finds it', async () => {
    const { shelf, pass, screen, place, store } = await play();
    await pass(34_000);
    screen.close();
    expect(shelf.list).toEqual([]);
    const next = await SaveShelf.open(store, new LeftBehind(place));
    expect(next.list).toHaveLength(1);
    // Never more than a few seconds of play behind.
    expect(next.list[0]?.tick).toBeGreaterThanOrEqual(280);
    expect(place.length).toBe(0);
    const again = await play(await next.file(next.list[0]?.id ?? 0));
    expect(again.world.getState().tick).toBe(next.list[0]?.tick);
  });

  it('once, when leaving was quick enough to be saved in both ways', async () => {
    const { pass, screen, place, store } = await play();
    await pass(12_000);
    screen.hide(true);
    screen.close();
    await settle();
    expect(place.length).toBe(1);
    const next = await SaveShelf.open(store, new LeftBehind(place));
    expect(next.list).toHaveLength(1);
    expect(next.list[0]?.tick).toBe(120);
    expect(place.length).toBe(0);
  });

  it('and says so when that fails, until it works again', async () => {
    const { pass, screen, store, keeper } = await play();
    const told: (string | undefined)[] = [];
    keeper.subscribe(() => told.push(keeper.problem));
    await pass(3000);
    store.fails = NO_ROOM;
    screen.hide(true);
    await settle();
    await expect(keeper.save('x')).rejects.toThrow(NO_ROOM);
    await expect(keeper.leave()).rejects.toThrow(NO_ROOM);
    delete store.fails;
    screen.hide(false);
    screen.hide(true);
    await settle();
    expect(told).toEqual([NO_ROOM, undefined]);
  });

  it('no more after it is closed', async () => {
    const { pass, screen, shelf, keeper, place } = await play();
    await pass(12_000);
    keeper.close();
    screen.hide(true);
    screen.close();
    await pass(6 * MINUTE);
    expect([shelf.list.length, place.length]).toEqual([0, 0]);
  });
});

describe('the saves of a browser', () => {
  it('cannot be kept where it does not allow it', async () => {
    const shelf = await SaveShelf.open();
    expect([shelf.works, shelf.list]).toEqual([false, []]);
    await expect(shelf.file(1)).rejects.toThrow(NOT_ALLOWED);
  });

  it('say why one cannot be loaded', async () => {
    const { keeper, shelf, store } = await play();
    await keeper.save('Mine');
    const [mine] = shelf.list;
    if (!mine) throw new Error('not saved');
    expect(shelf.problem(mine)).toBeUndefined();
    await store.add({ ...mine, version: '0.2.0' }, new Uint8Array(), []);
    await shelf.look();
    const old = shelf.list.find(({ version }) => version === '0.2.0');
    expect(old && shelf.problem(old)).toContain('an older version of the game, 0.2.0');

    const thread = testThread({ data, clock: new TestClock() });
    const damaged = (await shelf.file(mine.id)).slice(0, -1);
    const error: unknown = await WorkerSession.load(damaged, { thread }).catch((e: unknown) => e);
    shelf.refuse(mine.id, error);
    expect(shelf.problem(mine)).toBe('This save is damaged, so it was not loaded.');
    await shelf.remove(mine.id);
    expect(shelf.list).toHaveLength(1);
  });

  it('a page that closes with no room left does not break', async () => {
    const { pass, screen, place } = await play(undefined, { room: 10 });
    await pass(12_000);
    screen.close();
    expect(place.length).toBe(0);
    place.setItem('alive.left.x', 'junk');
    expect(new LeftBehind(place).all()).toEqual([]);
    expect(place.length).toBe(0);
  });
});
