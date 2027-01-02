import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { idToCell } from '@alive/hex';
import type { DummyCommand, Fx, System, World } from '@alive/sim';
import { add, fx, loadWorld, startGame, SYSTEMS } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { zoomLevel } from '../render/camera.ts';
import { knownMap } from '../render/known-map.ts';
import { dateAfter } from './calendar.ts';
import { describeGame } from './describe-game.ts';
import type { HostOptions } from './game-host.ts';
import { LiveSession } from './live-session.ts';
import { TestClock, testThread } from './test-thread.ts';
import { WorkerSession } from './worker-session.ts';

const data = loadGameData(gameData);
const settings = { seed: 33, civilisations: 1, size: 'small' } as const;

async function begin(options: Partial<HostOptions> = {}, civilisations = 1) {
  const clock = new TestClock();
  const thread = testThread({ data, clock, ...options });
  const world = await WorkerSession.start({ ...settings, civilisations }, { thread });
  const session = new LiveSession(world);
  let calls = 0;
  session.subscribe(() => (calls += 1));
  return { clock, thread, world, session, calls: () => calls };
}
const DAY = 2000;

describe('the panels on a real world', () => {
  it('shows a new world as it is: a camp of ten on the first day', async () => {
    const { session, world } = await begin();
    expect(session.getState()).toMatchObject({
      civ: 'Ashvale',
      era: 'Stone era',
      date: { year: 1, season: 'Spring', day: 1 },
      speed: 1,
      settlements: [{ name: 'Ashvale', tier: 'Camp', people: 10 }],
    });
    expect(world.getState().settlements[0]?.regions).toEqual([world.getState().start]);
  });

  it('tells the technology tree what people know, and follows their research', async () => {
    const { clock, session, world } = await begin();
    expect(session.getState().learning).toMatchObject({
      known: ['flint_knapping'],
      technology: null,
      people: 10,
    });
    const line = session.getState().learning?.line ?? [];
    expect(line.length).toBeGreaterThan(3);
    for (let day = 0; day < 75; day++) {
      clock.pass(DAY);
      await new Promise((done) => setImmediate(done));
    }
    // Something has begun by now, or is known already.
    const { research } = (await loadWorld(await world.save(), data)).civilisations[0] ?? {};
    const now = session.getState().learning;
    expect(now).toMatchObject({ technology: research?.technology, done: research?.done });
    expect(now?.technology ?? now?.known[1]).toBeTruthy();
    expect(now?.line).not.toContain(now?.technology);
  });

  it('makes nothing up that the world does not have', async () => {
    const { session } = await begin();
    const {
      settlements: [settlement],
      orders,
      offers,
      messages,
      decision,
    } = session.getState();
    expect(session.getState()).not.toHaveProperty('stores');
    expect(session.getState()).not.toHaveProperty('research');
    expect(settlement).not.toHaveProperty('food');
    expect(settlement).not.toHaveProperty('others');
    expect(settlement).toMatchObject({ work: [], stores: [], sites: [], sharedWith: [] });
    expect([orders, offers, messages, decision]).toEqual([[], [], [], undefined]);
  });

  it('shows what changes in the world, and the names it gets', async () => {
    const change: System = {
      name: 'change',
      every: 'tick',
      run(world: World) {
        const [people, camp] = [world.civilisations[0], world.settlements[0]];
        if (world.tick !== 4 || !people || !camp) return;
        people.name = 'Fenwatch';
        camp.name = 'Old Reed';
        camp.people = fx(12.7);
        camp.jobs = [
          { kind: 'learn', workers: 1 },
          { kind: 'gather', resource: 'berries', workers: 3 },
          { kind: 'gather', resource: 'wood', workers: 2 },
        ];
      },
    };
    const { clock, session } = await begin({ systems: [...SYSTEMS, change] });
    clock.pass(500);
    expect(session.getState()).toMatchObject({
      civ: 'Fenwatch',
      settlements: [
        {
          name: 'Old Reed',
          people: 12,
          work: [
            { kind: 'Gathering', people: 5, parts: ['Berries 3', 'Wood 2'] },
            { kind: 'Learning', people: 1, parts: [] },
          ],
        },
      ],
    });
  });

  it('shows people at work, and what they bring home, from the first day', async () => {
    const { clock, session } = await begin();
    clock.pass(DAY);
    const { stores, settlements } = session.getState();
    expect(stores?.[0]).toMatchObject({ id: 'food', foodGroups: 1 });
    expect(settlements[0]?.work).toMatchObject([{ kind: 'Gathering', people: 6 }]);
    expect(settlements[0]?.stores[0]?.name).toBe('Food');
    clock.pass(29 * DAY);
    const later = session.getState();
    expect(later.settlements[0]?.homes.room).toBe(15);
    expect(later.settlements[0]?.people).toBeGreaterThan(10);
    expect(later.stores?.map(({ id }) => id)).toContain('tools');
  });

  it('names the era after the last opening technology that is known', async () => {
    const { world } = await begin();
    const view = world.getState();
    const era = (...technologies: string[]) =>
      describeGame({ ...view, civilisation: { ...view.civilisation, technologies } }).era;
    expect(era()).toBe('Stone era');
    expect(era('flint_knapping', 'pottery')).toBe('Stone era');
    const known: string[] = [];
    for (const { name, signature } of data.eras) {
      if (signature) known.push(signature);
      expect(era(...known)).toBe(`${name} era`);
    }
  });

  it('shows what is being learned, rounded down', async () => {
    const { world } = await begin();
    const view = world.getState();
    for (const { id, name, research: price } of data.technologies) {
      const learn = (done: number) =>
        describeGame({
          ...view,
          civilisation: {
            ...view.civilisation,
            research: { technology: id, done: done as Fx, next: null },
          },
        }).research;
      expect(learn(0)).toEqual({ technology: name, percent: 0 });
      expect(learn(Math.ceil(price * 0.62))).toEqual({ technology: name, percent: 62 });
      expect(learn(price - 1)).toEqual({ technology: name, percent: 99 });
      expect(learn(price)).toEqual({ technology: name, percent: 100 });
    }
  });

  it('shows research that begins and goes on in the world', async () => {
    const learn: System = {
      name: 'learn',
      every: 'tick',
      run({ civilisations: [people] }) {
        if (!people) return;
        people.research = {
          technology: 'pottery',
          done: add(people.research.done, fx(1)),
          next: null,
        };
      },
    };
    const { clock, session } = await begin({ systems: [...SYSTEMS, learn] });
    clock.pass(500);
    const { research } = session.getState();
    expect(research?.technology).toBe('Pottery');
    const first = research?.percent ?? 0;
    expect(first).toBeGreaterThan(0);
    clock.pass(500);
    expect(session.getState().research?.percent).toBeGreaterThan(first);
  });

  it('tells the panels twice a day, not on every tick, and keeps the other parts', async () => {
    const { clock, session, world, calls } = await begin();
    const before = session.getState();
    // The first tick of a day has all its work, and the last one brings the next date.
    clock.pass(100);
    expect(calls()).toBe(1);
    const morning = session.getState();
    expect(morning.settlements).not.toBe(before.settlements);
    clock.pass(DAY - 200);
    expect(world.getState().tick).toBe(19);
    expect(calls()).toBe(1);
    expect(session.getState()).toBe(morning);
    clock.pass(100);
    expect(calls()).toBe(2);
    const after = session.getState();
    expect(after.date.day).toBe(2);
    expect(after.settlements).toBe(morning.settlements);
    expect(after.stores).toBe(morning.stores);
    expect(after.guidance).toBe(before.guidance);
    clock.pass(9 * DAY);
    expect(calls()).toBe(20);
  });

  it('sets priorities, way of life and speed in the world, also while paused', async () => {
    const { session, world } = await begin();
    session.send({ type: 'SetSpeed', speed: 0 });
    session.send({ type: 'SetFocus', area: 'trade', level: 'high' });
    session.send({ type: 'SetWayOfLife', area: 'land', choice: 2 });
    const { speed, guidance } = session.getState();
    expect(speed).toBe(0);
    expect(guidance.focus.trade).toBe('high');
    expect(guidance.wayOfLife.land).toBe(2);
    const saved = await loadWorld(await world.save(), data);
    expect(saved.civilisations[0]?.focus.trade).toBe('high');
    expect(saved.civilisations[0]?.wayOfLife.land).toBe(2);
  });

  it('tells how a new way of life settles in, also while paused', async () => {
    const { clock, session } = await begin();
    clock.pass(3 * DAY);
    session.send({ type: 'SetSpeed', speed: 0 });
    session.send({ type: 'SetWayOfLife', area: 'food', choice: 0 });
    expect(session.getState().wayChanges).toMatchObject({ food: { now: 'waits' } });
    session.send({ type: 'SetSpeed', speed: 1 });
    clock.pass(DAY);
    expect(session.getState().wayChanges).toMatchObject({
      food: { now: 'settling', daysLeft: 14 },
    });
    clock.pass(14 * DAY);
    expect(session.getState().wayChanges).toMatchObject({ food: { now: 'settled' } });
    clock.pass(3 * DAY);
    expect(session.getState().wayChanges).toEqual({});
  });

  it('does not send a command that breaks a rule', async () => {
    const { session, calls } = await begin();
    session.send({ type: 'SetFocus', area: 'trade', level: 'high' });
    session.send({ type: 'SetFocus', area: 'culture', level: 'high' });
    session.send({ type: 'SetFocus', area: 'expansion', level: 'high' });
    session.send({ type: 'GiveOrder', order: 'gatherFood' });
    expect(calls()).toBe(2);
    expect(session.getState().guidance.focus.expansion).toBe('normal');
  });

  it('gives commands only for its own people, whatever the screen says', async () => {
    const { session, world } = await begin({}, 3);
    const forged = { type: 'SetFocus', area: 'trade', level: 'high', civ: 1 } as const;
    session.send(forged);
    const saved = await loadWorld(await world.save(), data);
    expect(saved.civilisations.map(({ focus }) => focus.trade)).toEqual([
      'high',
      'normal',
      'normal',
    ]);
  });

  it('says so when the world breaks, and what a people without a home looks like', async () => {
    const faulty: System = {
      name: 'faulty',
      every: 'tick',
      run({ tick }) {
        if (tick === 2) throw new Error('a broken rule');
      },
    };
    const { clock, session } = await begin({
      systems: [faulty],
      start: (chosen) => ({ ...startGame(chosen, data), settlements: [] }),
    });
    expect(session.getState().settlements).toEqual([]);
    clock.pass(1000);
    expect(session.getState()).toMatchObject({ stopped: 'a broken rule', speed: 0 });
  });

  it('is not disturbed by changes that no panel shows', async () => {
    const { session, world, calls } = await begin();
    const stir: DummyCommand = { type: 'Dummy', slot: 1, amount: fx(3) };
    const before = session.getState();
    world.send(stir);
    expect(calls()).toBe(0);
    expect(session.getState()).toBe(before);
  });
});

describe('a region for the panels', () => {
  it('stays up to date, and tells when land changes', async () => {
    let wooded = -1;
    const cut: System = {
      name: 'cut',
      every: 'tick',
      run({ tick, deposits, regions }) {
        const wood = deposits.find(
          ({ resource, region }) => resource === 'wood' && regions[region]?.fog[0] === 2,
        );
        if (tick !== 4 || !wood) return;
        wooded = wood.region;
        wood.left = fx(400);
      },
    };
    const { clock, session, calls } = await begin({ systems: [cut] });
    clock.pass(400);
    expect(calls()).toBe(0);
    clock.pass(100);
    expect(calls()).toBe(1);
    expect(session.region(wooded)?.resources).toContainEqual({
      name: 'Wood',
      left: 400,
      size: 1000,
    });
    expect(session.region(-1)).toBeUndefined();
  });
});

describe('the date', () => {
  it('follows the design data', () => {
    const { daysPerSeason, daysPerYear } = data.defaults.time;
    expect(dateAfter(0)).toEqual({ year: 1, season: 'Spring', day: 1 });
    expect(dateAfter(daysPerSeason - 1)).toEqual({ year: 1, season: 'Spring', day: 15 });
    expect(dateAfter(daysPerSeason)).toEqual({ year: 1, season: 'Summer', day: 1 });
    expect(dateAfter(daysPerYear - 1)).toEqual({ year: 1, season: 'Winter', day: 15 });
    expect(dateAfter(daysPerYear)).toEqual({ year: 2, season: 'Spring', day: 1 });
  });
});

describe('the map of the land a people knows', () => {
  it('starts close enough to see people, on every screen', async () => {
    const { start, phoneStart = start } = knownMap((await begin()).world.getState(), 'Ashvale');
    expect([start, phoneStart].map(({ zoom }) => zoomLevel(zoom))).toEqual(['Close', 'Close']);
  });

  it('shows the land around the camp, and says nothing about the rest', async () => {
    const { world } = await begin();
    const view = world.getState();
    const map = knownMap(view, 'Ashvale');
    const cell = idToCell(view.size, view.start ?? -1);
    const camp = { id: 0, name: 'Ashvale', civ: 0, tier: 'camp', people: 10, regions: 1 };
    expect(map.homes).toEqual([{ ...camp, cell, first: true, buildings: [], jobs: [] }]);
    const known = map.regions.filter(({ fog }) => fog !== 'hidden');
    expect(known).toHaveLength(19);
    expect(known.filter(({ owner }) => owner === 0)).toHaveLength(1);
    for (const region of map.regions) {
      const secret = view.regions[region.cell.row * view.size.cols + region.cell.col] === null;
      expect(region.fog === 'hidden').toBe(secret);
      if (secret) expect(region.terrain).toBeUndefined();
      else expect(region.terrain).toBeDefined();
    }
  });
});
