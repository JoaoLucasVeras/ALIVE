import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import type { Fx } from '../fx.ts';
import { fx } from '../fx.ts';
import type { LifeChoice } from '../guidance.ts';
import { beginLearning, canLearn, canPayFor } from '../research.ts';
import { createSettlement } from '../settlement.ts';
import { amountOf, createStore, putIn } from '../store.ts';
import { createWorld } from '../world.ts';
import { research } from './research.ts';

const data = loadGameData(gameData);
const technology = (id: string) => {
  const found = data.technologies.find((row) => row.id === id);
  if (!found) throw new Error(`no technology ${id}`);
  return found;
};

/** One people of so many that is learning something, with what is in its store. */
function people(count: number, learning: LifeChoice = 1, goods: Record<string, number> = {}) {
  const world = createWorld({ seed: 1, civilisations: 1 }, data, testMap());
  const [civ] = world.civilisations;
  if (!civ) throw new Error('no people');
  civ.habits.learning = { ...civ.habits.learning, now: fx(learning), toward: learning };
  const home = { ...createSettlement(0, 0, 45), people: fx(count), store: 0 };
  world.settlements.push(home);
  const store = createStore(0);
  for (const [good, amount] of Object.entries(goods)) putIn(store, good, fx(amount));
  world.stores.push(store);
  const pass = (days = 1): void => {
    for (let i = 0; i < days; i++) research(world, data);
  };
  return { world, civ, home, store, pass };
}

describe('learning', () => {
  it('goes by the day, as fast as there are people', () => {
    const { civ, store, pass } = people(20);
    beginLearning(civ, technology('foraging_lore'), store);
    pass();
    expect(civ.research).toEqual({ technology: 'foraging_lore', done: fx(1), next: null });
  });

  it('ends when it has cost what the table says, and then nothing is being learned', () => {
    const { civ, store, pass } = people(20);
    beginLearning(civ, technology('foraging_lore'), store);
    pass(29);
    expect(civ.technologies).not.toContain('foraging_lore');
    pass();
    expect(civ.technologies).toContain('foraging_lore');
    expect(civ.research).toEqual({ technology: null, done: 0, next: null });
  });

  it('uses up its goods when it begins, and cannot begin without them', () => {
    const { civ, store } = people(20, 1, { wood: 12 });
    beginLearning(civ, technology('fire_keeping'), store);
    expect(amountOf(store, 'wood')).toBe(fx(2));
    expect(canPayFor(technology('hunting_traps'), store)).toBe(false);
    expect(() => beginLearning(civ, technology('hunting_traps'), store)).toThrow('hunting_traps');
    expect(amountOf(store, 'wood')).toBe(fx(2));
  });

  it('is faster in a place whose work is learning, and with tablets, which are used up', () => {
    const plain = people(20);
    const busy = people(20);
    busy.home.roles = ['learning'];
    const tablets = data.knowledgeGoods[0];
    if (!tablets) throw new Error('no knowledge goods');
    const made = data.recipes.find(({ makes }) => makes === tablets.id)?.building ?? '';
    const reading = people(20, 1, { [tablets.id]: 5 });
    reading.home.buildings = [made];
    for (const { civ, store, pass } of [plain, busy, reading]) {
      beginLearning(civ, technology('foraging_lore'), store);
      pass();
    }
    expect(plain.civ.research.done).toBe(fx(1));
    expect(busy.civ.research.done).toBe(fx(1.5));
    expect(reading.civ.research.done).toBeGreaterThan(fx(1));
    expect(amountOf(reading.store, tablets.id)).toBeLessThan(fx(5));
  });
});

describe('the way of life', () => {
  const after = (choice: LifeChoice): Fx => {
    const { civ, store, pass } = people(20, choice);
    beginLearning(civ, technology('foraging_lore'), store);
    pass(10);
    return civ.research.done;
  };
  it('makes learning slower with elders, and faster where everyone tries new ideas', () => {
    expect([after(0), after(1), after(2)]).toEqual([fx(7.5), fx(10), fx(15)]);
  });

  it('keeps the days without goods with elders only', () => {
    const waiting = ([0, 1, 2] as const).map((choice) => {
      const { civ, pass } = people(20, choice);
      civ.research.next = 'fire_keeping';
      pass(10);
      return civ.research.done;
    });
    expect(waiting).toEqual([fx(7.5), 0, 0]);
  });

  it('never lets what was kept be more than the whole, and uses it', () => {
    const { civ, store, pass } = people(20, 0, { wood: 10 });
    civ.research.next = 'fire_keeping';
    pass(100);
    expect(civ.research.done).toBe(technology('fire_keeping').research);
    beginLearning(civ, technology('fire_keeping'), store);
    pass();
    expect(civ.technologies).toContain('fire_keeping');
  });
});

describe('what can be learned', () => {
  it('needs what comes before it', () => {
    const prospecting = technology('prospecting');
    expect(canLearn([], prospecting, data)).toBe(false);
    expect(canLearn(['flint_knapping'], prospecting, data)).toBe(true);
    expect(canLearn(['flint_knapping', 'prospecting'], prospecting, data)).toBe(false);
  });

  it('is only what does something already', () => {
    const waits = technology('storytelling');
    expect(waits.offered).toBe(false);
    expect(canLearn([], waits, data)).toBe(false);
  });

  it('opens an era after six technologies of the one before', () => {
    const first = data.technologies.find(({ signature, era }) => signature && era === 'bronze');
    if (!first) throw new Error('nothing opens the Bronze era');
    const opening = { ...first, offered: true, requires: [] };
    const stone = data.technologies.filter(({ era }) => era === 'stone').map(({ id }) => id);
    expect(canLearn(stone.slice(0, 5), opening, data)).toBe(false);
    expect(canLearn(stone.slice(0, 6), opening, data)).toBe(true);
  });
});
