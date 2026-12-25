import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import type { GivenCommand } from '../commands.ts';
import { hashWorld } from '../hash-world.ts';
import { step } from '../step.ts';
import type { World } from '../world.ts';
import { createWorld } from '../world.ts';
import { applyCommands } from './apply-commands.ts';

const data = loadGameData(gameData);
const newWorld = (): World => createWorld({ seed: 3, civilisations: 3 }, data, testMap());

describe('guidance given during a game', () => {
  it('changes the priorities and way of life of the people it is for, and no other', () => {
    const world = newWorld();
    const others = JSON.stringify([world.civilisations[0], world.civilisations[2]]);
    applyCommands(world, [
      { type: 'SetFocus', civ: 1, area: 'trade', level: 'high' },
      { type: 'SetWayOfLife', civ: 1, area: 'food', choice: 0 },
    ]);
    expect(world.civilisations[1]?.focus).toMatchObject({ trade: 'high', culture: 'normal' });
    expect(world.civilisations[1]?.wayOfLife).toMatchObject({ food: 0, work: 1 });
    expect(JSON.stringify([world.civilisations[0], world.civilisations[2]])).toBe(others);
  });

  it('keeps at most two areas High, whatever is sent', () => {
    const world = newWorld();
    const high = (area: 'trade' | 'culture' | 'expansion'): GivenCommand => ({
      type: 'SetFocus',
      civ: 0,
      area,
      level: 'high',
    });
    applyCommands(world, [high('trade'), high('culture'), high('expansion')]);
    expect(world.civilisations[0]?.focus).toMatchObject({ expansion: 'normal', culture: 'high' });
  });

  it('ignores what makes no sense, and commands that nothing carries out yet', () => {
    const world = newWorld();
    const before = hashWorld(world);
    const odd = [
      { type: 'SetFocus', civ: 9, area: 'trade', level: 'high' },
      { type: 'SetFocus', area: 'trade', level: 'high' },
      { type: 'SetFocus', civ: 0, area: '__proto__', level: 'high' },
      { type: 'SetWayOfLife', civ: 0, area: 'food', choice: 7 },
      { type: 'GiveOrder', civ: 0, order: 'gatherFood' },
      { type: 'Nonsense', civ: 0 },
    ] as unknown as GivenCommand[];
    applyCommands(world, odd);
    expect(hashWorld(world)).toBe(before);
  });

  it('gives the same world between two ticks as with the next tick', () => {
    const [between, within] = [newWorld(), newWorld()];
    const command: GivenCommand = { type: 'SetFocus', civ: 2, area: 'culture', level: 'low' };
    applyCommands(between, [command]);
    step(between, data);
    step(within, data, [command]);
    expect(hashWorld(between)).toBe(hashWorld(within));
  });
});
