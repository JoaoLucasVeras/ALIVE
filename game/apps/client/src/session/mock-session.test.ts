import { describe, expect, it } from 'vitest';
import { MockSession } from './mock-session.ts';

/** Lets game time pass in small steps, as the page does. */
function wait(session: MockSession, seconds: number): void {
  for (let i = 0; i < Math.round(seconds * 10); i++) session.advance(0.1);
}
const day = 2; // seconds

/** The goods on the camp's panel, all groups together. */
const goodsOf = (session: MockSession) =>
  session.getState().settlements[0].stores.flatMap(({ goods }) => goods);
const foodOf = (session: MockSession) => goodsOf(session).find(({ id }) => id === 'food');

describe('the sample game', () => {
  it('starts like the mockup: ten people, three tents, year 1', () => {
    const {
      settlements: [settlement],
      date,
      orders,
      offers,
    } = new MockSession().getState();
    expect(settlement).toMatchObject({
      people: 10,
      homes: { words: 'Three tents.' },
      huts: [0, 0],
    });
    expect(settlement.stores).toMatchObject([
      { name: 'Food', goods: [{ amount: 60 }] },
      { name: 'Materials', goods: [{ amount: 10 }, { amount: 5 }] },
    ]);
    expect(date).toEqual({ year: 1, season: 'Spring', day: 1 });
    expect(orders).toEqual([]);
    expect(offers.map(({ order }) => order)).toEqual(['buildHuts', 'gatherFood', 'scoutEast']);
  });

  it('has the same stores in the top bar as in the camp', () => {
    const session = new MockSession();
    session.send({ type: 'GiveOrder', order: 'gatherFood' });
    for (let i = 0; i < 20; i++) {
      wait(session, 2 * day);
      const { stores } = session.getState();
      const amounts = (all: readonly { id: string; amount: number }[] = []) =>
        all.map(({ id, amount }) => [id, amount]);
      expect(amounts(stores)).toEqual(amounts(goodsOf(session)));
      const food = stores?.find(({ id }) => id === 'food');
      expect(food?.gained).toBe(foodOf(session)?.gained);
    }
  });

  it('says how many days the food lasts, and only while it goes down', () => {
    const session = new MockSession();
    const days = () => session.getState().stores?.find(({ id }) => id === 'food')?.daysLeft;
    expect(days()).toBe(150);
    session.send({ type: 'SetWayOfLife', area: 'work', choice: 2 });
    expect(days()).toBe(21);
    wait(session, 10 * day);
    expect(days()).toBe(11);
    session.send({ type: 'SetWayOfLife', area: 'work', choice: 0 });
    expect(days()).toBeUndefined();
  });

  it('counts days, seasons and years', () => {
    const session = new MockSession();
    wait(session, 15 * day);
    expect(session.getState().date).toEqual({ year: 1, season: 'Summer', day: 1 });
    wait(session, 45 * day);
    expect(session.getState().date).toEqual({ year: 2, season: 'Spring', day: 1 });
  });

  it('stands still when paused, and runs twice as fast at double speed', () => {
    const session = new MockSession();
    session.send({ type: 'SetSpeed', speed: 0 });
    const paused = session.getState();
    wait(session, 10);
    expect(session.getState()).toBe(paused);
    session.send({ type: 'SetSpeed', speed: 2 });
    wait(session, 3 * day);
    expect(session.getState().date.day).toBe(7);
  });

  it('carries out an order, then frees its slot', () => {
    const session = new MockSession();
    session.send({ type: 'GiveOrder', order: 'gatherFood' });
    const answer = (): void => {
      const { decision } = session.getState();
      if (decision) session.send({ type: 'AnswerDecision', id: decision.id, option: 1 });
    };
    expect(session.getState().orders[0]).toMatchObject({ daysLeft: 15, progress: 0 });
    wait(session, 10 * day + 0.1);
    answer();
    const before = foodOf(session)?.amount ?? 0;
    wait(session, 5 * day);
    const { orders, ordersFinished, messages } = session.getState();
    expect(foodOf(session)?.amount).toBeGreaterThan(before + 45);
    expect(foodOf(session)?.gained).toBe(54);
    expect(orders[0]?.done).toBe(true);
    expect(ordersFinished).toBe(1);
    expect(messages[0]?.text).toContain('54 more food');
    wait(session, 7);
    expect(session.getState().orders).toEqual([]);
    expect(foodOf(session)).not.toHaveProperty('gained');
  });

  it('raises the huts one after the other, and only once', () => {
    const session = new MockSession();
    session.send({ type: 'GiveOrder', order: 'buildHuts' });
    wait(session, 9 * day);
    const [first, second] = session.getState().settlements[0].huts;
    expect(first).toBeCloseTo(0.5, 1);
    expect(second).toBe(0);
    wait(session, 2 * day);
    const { decision } = session.getState();
    session.send({ type: 'AnswerDecision', id: decision?.id ?? 0, option: 0 });
    wait(session, 9 * day);
    const {
      settlements: [settlement],
      offers,
    } = session.getState();
    expect(settlement.huts).toEqual([1, 1]);
    expect(settlement.homes).toMatchObject({ words: 'Two huts.' });
    expect(offers.find(({ order }) => order === 'buildHuts')?.blocked).toBe(
      'That is already done.',
    );
  });

  it('moves workers for orders: six work, and the numbers always add up', () => {
    const session = new MockSession();
    const jobs = (): Record<string, number> =>
      Object.fromEntries(session.getState().settlements[0].work.map((w) => [w.kind, w.people]));
    expect(jobs()).toEqual({ Gathering: 3, Building: 3 });
    session.send({ type: 'GiveOrder', order: 'scoutEast' });
    expect(jobs()).toEqual({ Gathering: 3, Building: 1, Scouting: 2 });
    session.send({ type: 'GiveOrder', order: 'gatherFood' });
    expect(jobs()).toEqual({ Gathering: 4, Scouting: 2 });
    session.send({ type: 'GiveOrder', order: 'buildHuts' });
    expect(jobs()).toEqual({ Gathering: 2, Building: 2, Scouting: 2 });
  });

  it('cancels an order and says so', () => {
    const session = new MockSession();
    session.send({ type: 'GiveOrder', order: 'scoutEast' });
    session.send({ type: 'CancelOrder', id: session.getState().orders[0]?.id ?? 0 });
    expect(session.getState().orders).toEqual([]);
    expect(session.getState().messages[0]?.text).toMatch(/^Order cancelled: Follow the smoke/);
  });

  it('ignores commands that break a rule', () => {
    const session = new MockSession();
    session.send({ type: 'SetFocus', area: 'trade', level: 'high' });
    session.send({ type: 'SetFocus', area: 'culture', level: 'high' });
    const before = session.getState();
    session.send({ type: 'SetFocus', area: 'expansion', level: 'high' });
    session.send({ type: 'AnswerDecision', id: 1, option: 0 });
    expect(session.getState()).toBe(before);
  });

  it('suggests scouting first when an outward area is High, and says why', () => {
    const session = new MockSession();
    session.send({ type: 'SetFocus', area: 'trade', level: 'high' });
    const [first] = session.getState().offers;
    expect(first?.order).toBe('scoutEast');
    expect(first?.why).toContain('Because trade is High');
  });

  it('holds the game still until a decision is answered', () => {
    const session = new MockSession();
    session.send({ type: 'GiveOrder', order: 'gatherFood' });
    wait(session, 11 * day);
    const { decision, date } = session.getState();
    expect(decision?.kind).toBe('Newcomers');
    wait(session, 10 * day);
    expect(session.getState().date).toEqual(date);
    session.send({ type: 'AnswerDecision', id: decision?.id ?? 0, option: 1 });
    expect(session.getState().decision).toBeUndefined();
    wait(session, day);
    expect(session.getState().date).not.toEqual(date);
  });

  it('tells its listeners about changes until they stop listening', () => {
    const session = new MockSession();
    let calls = 0;
    const stop = session.subscribe(() => (calls += 1));
    session.advance(0.1);
    expect(calls).toBe(1);
    stop();
    session.advance(0.1);
    expect(calls).toBe(1);
  });

  it('changes a little as time passes, without any orders', () => {
    const session = new MockSession();
    wait(session, 10 * day);
    expect(foodOf(session)?.amount).toBeLessThan(60);
  });
});
