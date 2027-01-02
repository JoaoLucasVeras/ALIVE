import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { describe, expect, it } from 'vitest';
import { hashWorld } from '../hash-world.ts';
import { startGame } from '../start-game.ts';
import { step, TICKS_PER_DAY } from '../step.ts';
import { SYSTEMS } from '../systems/index.ts';
import type { World } from '../world.ts';
import { learningOutlook } from './learning-outlook.ts';

const data = loadGameData(gameData);
/** World 12 has reeds near the first home, and world 6 has none. */
const played = (seed: number, days: number): World => {
  const world = startGame({ seed, civilisations: 1, size: 'medium', shape: 'continent' }, data);
  play(world, days);
  return world;
};
const play = (world: World, days: number): void => {
  for (let i = 0; i < days * TICKS_PER_DAY; i++) step(world, data, [], SYSTEMS);
};
const ahead = (world: World) => {
  const outlook = learningOutlook(world, 0, data);
  if (!outlook) throw new Error('no home');
  return outlook;
};

describe('the outlook on learning', () => {
  it('changes nothing in the world', () => {
    const world = played(12, 137);
    const before = hashWorld(world);
    ahead(world);
    expect(hashWorld(world)).toBe(before);
  });

  it('begins with what people fetch goods for, and they do learn that next', () => {
    const world = played(12, 137);
    const [people] = world.civilisations;
    const { line, perDay } = ahead(world);
    expect(line[0]).toBe(people?.research.next);
    expect(new Set(line).size).toBe(line.length);
    const done = people?.research.done ?? 0;
    play(world, 1);
    expect((people?.research.done ?? 0) - done).toBeGreaterThanOrEqual(perDay);
    for (let day = 0; day < 40 && !people?.technologies.includes('hunting_traps'); day++) {
      play(world, 1);
    }
    play(world, 2);
    expect(people?.research.technology).toBe(line[0]);
  });

  it('leaves out what needs something that is nowhere near', () => {
    const { line, goods } = ahead(played(6, 20));
    expect(goods['reeds']).toEqual({ held: 0, from: null });
    expect(goods['wood']?.from).toBe('land');
    expect(goods['flint_tools']?.from).toBe('made');
    expect(line).not.toContain('fishing_nets');
    expect(line).not.toContain('basket_weaving');
    expect(line).toContain('agriculture');
  });

  it('is there only for a people with a home', () => {
    const world = played(12, 1);
    world.settlements = [];
    expect(learningOutlook(world, 0, data)).toBeUndefined();
  });
});
