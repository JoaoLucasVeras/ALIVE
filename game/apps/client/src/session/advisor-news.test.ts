import type { LifeChoice, Speed, World } from '@alive/sim';
import { applyCommands, fx, SPEEDS, startGame, step, TICKS_PER_DAY } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { AdvisorNews } from './advisor-news.ts';
import { StoreHistory } from './describe-stores.ts';
import { DESIGN } from './design-data.ts';
import { viewWorld } from './player-view.ts';
import type { Message } from './session-view.ts';
import { stewardStatus } from './steward-says.ts';
import type { WorldState } from './worker-session.ts';

/** Days in a minute at normal speed. */
const MINUTE = 30;

/** Plays a small world day by day, and remembers every message as it was when it was last seen. */
function play({
  seed = 7,
  food = 1 as LifeChoice,
  work = 1 as LifeChoice,
  speed = 1 as Speed,
} = {}) {
  const openings = [{ wayOfLife: { work, food } }];
  const world = startGame({ seed, civilisations: 1, size: 'small', openings }, DESIGN);
  const history = new StoreHistory();
  let news = new AdvisorNews();
  const all = new Map<number, Message & { day: number }>();
  let day = -1;
  const view = (): WorldState => ({ ...viewWorld(world, 0, DESIGN), speed });
  const look = (): void => {
    const now = view();
    history.note(day, now.stores);
    news.note(now, history, 'Ashvale');
    for (const one of news.messages) all.set(one.id, { ...one, day: all.get(one.id)?.day ?? day });
  };
  const pass = (days: number, change?: (world: World) => void): void => {
    for (let i = 0; i < days; i++) {
      while (world.tick % TICKS_PER_DAY !== 0) step(world, DESIGN);
      step(world, DESIGN);
      day += 1;
      change?.(world);
      look();
    }
  };
  const load = (): void => void (news = new AdvisorNews());
  const said = (): (Message & { day: number })[] => [...all.values()];
  const urgent = (): string[] =>
    news.messages.filter(({ level, over }) => level === 'urgent' && !over).map(({ text }) => text);
  return { world, pass, look, load, said, urgent, view };
}

describe('the advisors over ten years', () => {
  const game = play();
  game.pass(600);
  // Droughts, floods, a new village, new land and settlers are told on their day, and have their own tests.
  const ofLand =
    /rain|drought|river|water|We are a village now|We have spread to|ten of us have left|settlers have founded/;
  const calm = game.said().filter(({ level, text }) => level !== 'urgent' && !ofLand.test(text));

  it('say what happened and why, in whole sentences', () => {
    expect(game.said().length).toBeGreaterThan(15);
    for (const { text } of game.said()) {
      expect(text).toMatch(/^[A-Z][^_]*\.$/);
      expect(text).not.toMatch(/undefined|NaN|\[|\b0 /);
      expect(text.length).toBeLessThan(120);
    }
    // What scouts do, and why nobody founds a camp, has its own tests.
    const others = calm.filter(({ text }) => !/scout|new camp|road/.test(text));
    expect(others.length).toBeGreaterThan(5);
    const whys = others.filter(({ text }) => /, so |, though |waits for|ready/.test(text));
    expect(whys).toEqual(others);
  });

  it('say at most one thing a minute, but for what is urgent', () => {
    const gaps = calm.slice(1).map(({ day }, i) => day - (calm[i]?.day ?? 0));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(MINUTE);
    const fast = play({ speed: SPEEDS[2] ?? 2 });
    fast.pass(300);
    const notes = fast.said().filter(({ level, text }) => level !== 'urgent' && !ofLand.test(text));
    expect(notes.length).toBeLessThanOrEqual(5);
  });

  it('say the same thing again only when it comes back, as next winter', () => {
    const again = calm.flatMap(({ text, day }, i) => {
      const before = calm
        .slice(0, i)
        .reverse()
        .find((one) => one.text === text);
      return before ? [day - before.day] : [];
    });
    expect(Math.min(...again)).toBeGreaterThanOrEqual(45);
  });

  it('say the date and the place', () => {
    expect(game.said()[0]).toMatchObject({ when: 'Spring 1', place: { name: 'Ashvale' } });
    const [home] = game.world.settlements;
    expect(game.said()[0]?.place).toMatchObject({ settlement: home?.id, region: home?.regions[0] });
  });
});

describe('urgent news', () => {
  it('is there on the first day, and over three days after the danger', () => {
    const { pass, urgent, said } = play();
    pass(1);
    expect(urgent()).toEqual([
      'Nothing is in store yet, so everybody who can work is gathering food.',
    ]);
    pass(1);
    expect(urgent()).toEqual(['Food lasts 1 day again.']);
    pass(2);
    expect(urgent()).toEqual([]);
    expect(said()[0]).toMatchObject({ level: 'urgent', over: true });
    expect(said()[0]?.text).toMatch(/^Nothing is in store yet/);
  });

  it('appears on the day of the danger, whatever was said just before', () => {
    const { pass, urgent, world } = play();
    pass(40);
    expect(urgent()).toEqual([]);
    for (const store of world.stores) store.goods = [];
    pass(1);
    expect(urgent().some((text) => text.startsWith('We have no tools left'))).toBe(true);
  });

  it('counts the days without enough to eat, and says when homes are too full', () => {
    const { pass, urgent } = play();
    pass(1, ({ settlements: [home] }) => {
      if (!home) return;
      home.hungryDays = 2;
      home.reasons = home.reasons.map((reason) =>
        reason.goal === 'homes' ? { ...reason, cause: 'danger' } : reason,
      );
    });
    expect(urgent()).toContain(
      'We have not had enough to eat for 2 days, so everybody who can work is gathering food.',
    );
    expect(urgent()).toContain(
      'We are more people than our homes have room for, but new ones have to wait.',
    );
  });

  it('does not say "yet" of tools in a game that was loaded', () => {
    const { pass, load, urgent, world } = play();
    pass(40);
    load();
    for (const store of world.stores) store.goods = [];
    pass(1);
    expect(urgent().join()).toMatch(/We have no tools left/);
  });
});

describe('an answer to the player', () => {
  const choose = (area: 'food' | 'learning' | 'newcomers', after = 40) => {
    const game = play();
    game.pass(after);
    applyCommands(game.world, [{ type: 'SetWayOfLife', area, choice: 0, civ: 0 }]);
    game.pass(MINUTE + 2);
    return game.said().filter(({ text }) => text.startsWith('You chose'));
  };

  it('comes within a minute, wherever the pause is, and leads nowhere', () => {
    for (const after of [20, 32, 45]) {
      const [answer, ...more] = choose('food', after);
      expect(answer?.text).toBe('You chose “Save for winter”, so we try to keep food for 15 days.');
      expect(answer).not.toHaveProperty('place');
      expect(more).toEqual([]);
    }
  });

  it('is not given for what does nothing yet', () => {
    expect(choose('newcomers')).toEqual([]);
  });
});

describe('the line of the Steward', () => {
  it('says how long food and tools last', () => {
    const { world, pass, view } = play();
    expect(stewardStatus(view())).toBe('Getting ready for the first day.');
    pass(1);
    expect(stewardStatus(view())).toBe('Food for less than a day, no tools.');
    const [store] = world.stores;
    if (!store) throw new Error('no store');
    // Ten people eat 4 a day, and six workers use up one tool in so many days.
    store.goods = [
      { good: 'berries', amount: fx(30) },
      { good: 'flint_tools', amount: fx(3) },
    ];
    expect(stewardStatus(view())).toMatch(/^Food for 7 days, tools for \d+\.$/);
    store.goods = [];
    expect(stewardStatus(view())).toBe('No food in store, no tools.');
  });

  it('looks once a day, however often it is called', () => {
    const { pass, look, said } = play();
    pass(5);
    const before = structuredClone(said());
    for (let i = 0; i < 50; i++) look();
    expect(said()).toEqual(before);
  });
});
