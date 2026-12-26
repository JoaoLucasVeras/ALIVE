import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { describe, expect, it } from 'vitest';
import type { GoalSize } from './goals.ts';
import {
  GAME_LENGTHS,
  GOAL_SIZES,
  LENGTH_GOALS,
  lengthOf,
  resizeGoal,
  turnWay,
  USUAL_GOALS,
  WAYS_TO_WIN,
} from './goals.ts';

const GOALS = Object.keys(GOAL_SIZES) as GoalSize[];

describe('goals', () => {
  it('starts with every way on and the numbers of the medium length', () => {
    expect(WAYS_TO_WIN.every((way) => USUAL_GOALS.on[way])).toBe(true);
    expect(lengthOf(USUAL_GOALS)).toBe('medium');
  });

  it('knows each length by its numbers, and none for numbers of your own', () => {
    for (const length of GAME_LENGTHS) {
      expect(lengthOf({ ...USUAL_GOALS, ...LENGTH_GOALS[length] })).toBe(length);
    }
    expect(lengthOf({ ...USUAL_GOALS, people: 2000 })).toBeUndefined();
  });

  it('gives every length sizes that can also be set by hand', () => {
    for (const length of GAME_LENGTHS) {
      for (const goal of GOALS) {
        expect(GOAL_SIZES[goal] as readonly unknown[]).toContain(LENGTH_GOALS[length][goal]);
      }
    }
  });

  it('names every era of the design data after the first, in order', () => {
    const [, ...later] = loadGameData(gameData).eras;
    expect(GOAL_SIZES.era).toEqual(later.map(({ id }) => id));
  });

  it('turns ways off and on, but never the last one', () => {
    let goals = USUAL_GOALS;
    for (const way of ['prosperity', 'knowledge', 'influence'] as const)
      goals = turnWay(goals, way);
    expect(WAYS_TO_WIN.filter((way) => goals.on[way])).toEqual(['conquest']);
    expect(turnWay(goals, 'conquest')).toBe(goals);
    expect(turnWay(goals, 'influence').on.influence).toBe(true);
    expect(USUAL_GOALS.on.prosperity).toBe(true);
  });

  it('goes through every size of a goal, and stops at both ends', () => {
    for (const goal of GOALS) {
      const sizes = GOAL_SIZES[goal];
      let goals = { ...USUAL_GOALS, [goal]: sizes[0] };
      expect(resizeGoal(goals, goal, -1)).toBe(goals);
      const seen = [goals[goal]];
      while (resizeGoal(goals, goal, 1) !== goals) {
        goals = resizeGoal(goals, goal, 1);
        seen.push(goals[goal]);
      }
      expect(seen).toEqual(sizes);
    }
  });
});
