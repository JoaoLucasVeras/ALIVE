import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { describe, expect, it } from 'vitest';
import { fx } from '../fx.ts';
import type { FocusLevel } from '../guidance.ts';
import { startGame } from '../start-game.ts';
import { step, TICKS_PER_DAY } from '../step.ts';
import { openStore } from '../storage.ts';
import { amountOf, putIn } from '../store.ts';
import { eat } from '../systems/eating.ts';
import { planDay } from './plan-day.ts';

const data = loadGameData(gameData);

/** One people in a small world, with what its camp holds and knows. */
function begin(
  goods: Record<string, number>,
  { level = 'normal' as FocusLevel, known = ['foraging_lore'], people = 10 } = {},
) {
  const openings = [{ focus: { technology: level } }];
  const world = startGame({ seed: 3, civilisations: 1, size: 'small', openings }, data);
  const [home] = world.settlements;
  const [civ] = world.civilisations;
  if (!home || !civ) throw new Error('no camp');
  home.people = fx(people);
  civ.technologies.push(...known);
  const store = openStore(world, home);
  for (const [good, amount] of Object.entries(goods)) putIn(store, good, fx(amount));
  const why = () => home.reasons.find(({ goal }) => goal === 'learning');
  const plan = () => planDay(world, civ, data);
  return { world, home, civ, store, plan, why };
}
const PLENTY = { berries: 200, flint_tools: 15 };

describe('what people learn next', () => {
  it('is what costs no goods first, on the first day', () => {
    const { civ, plan } = begin({}, { known: [] });
    plan();
    expect(civ.research.technology).toBe('foraging_lore');
  });

  it('is nothing that is of no use where they live', () => {
    const { civ, plan } = begin({ ...PLENTY, reeds: 20 });
    // No fish lies near this camp, so nets help nobody.
    plan();
    expect(civ.research.technology).not.toBe('fishing_nets');
  });

  it('stays the same while they look for its goods', () => {
    const { civ, store, plan } = begin({ berries: 200, flint_tools: 5 });
    plan();
    const { next } = civ.research;
    expect(next).not.toBeNull();
    putIn(store, 'wild_grain', fx(2));
    plan();
    expect(civ.research.next ?? civ.research.technology).toBe(next);
  });

  it('ends when they know all that is offered', () => {
    const offered = data.technologies.filter((row) => row.offered).map(({ id }) => id);
    const { civ, plan, why } = begin(PLENTY, { known: offered });
    plan();
    expect(civ.research).toEqual({ technology: null, done: 0, next: null });
    expect(why()).toBeUndefined();
  });
});

describe('the goods for it', () => {
  it('are used up on the day people begin', () => {
    const { civ, store, plan } = begin({ ...PLENTY, wood: 60 });
    plan();
    expect(civ.research).toMatchObject({ technology: 'fire_keeping', next: null });
    expect(amountOf(store, 'wood')).toBe(fx(50));
  });

  it('are not taken from people in danger', () => {
    const { civ, store, plan } = begin({ wood: 60 });
    plan();
    expect(civ.research.technology).toBeNull();
    expect(amountOf(store, 'wood')).toBe(fx(60));
  });

  it('are kept from the pot when they can be eaten, but nobody goes hungry for them', () => {
    const known = ['foraging_lore', 'fire_keeping', 'hunting_traps', 'prospecting'];
    const eatFrom = (goods: Record<string, number>) => {
      const { world, home, civ, store } = begin(goods, { known });
      civ.research.next = 'agriculture';
      home.jobs = [];
      const systems = [{ name: 'eating', every: 'day', run: eat }] as const;
      step(world, data, [], systems);
      return { left: amountOf(store, 'wild_grain'), hungry: home.hungryDays };
    };
    expect(eatFrom({ berries: 30, wild_grain: 6 })).toEqual({ left: fx(6), hungry: 0 });
    expect(eatFrom({ wild_grain: 6 })).toEqual({ left: fx(2), hungry: 0 });
  });
});

describe('the Technology priority', () => {
  /** The day on which the second technology begins. */
  const second = (level: FocusLevel): number => {
    const { world, civ } = begin({}, { level, known: [] });
    for (let day = 1; day <= 100; day++) {
      for (let tick = 0; tick < TICKS_PER_DAY; tick++) step(world, data);
      const { technology } = civ.research;
      if (technology && technology !== 'foraging_lore') return day;
    }
    return 101;
  };

  it('on High makes them ready sooner', () => {
    expect(second('high')).toBeLessThan(second('normal') - 5);
  });

  it('is only given as the reason when it is', () => {
    const goods = { ...PLENTY, wood: 1 };
    const [high, normal] = (['high', 'normal'] as const).map((level) => {
      const game = begin(goods, { level });
      game.home.buildings = ['house', 'house'];
      game.plan();
      return game.why();
    });
    expect(normal?.cause).toBe('need');
    if (!high || !normal) throw new Error('nothing to learn');
    expect(high.workers).toBeGreaterThanOrEqual(normal.workers);
    expect(high.cause).toBe(high.workers > normal.workers ? 'priority' : 'need');
  });
});
