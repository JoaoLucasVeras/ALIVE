import { testMap } from '@alive/mapgen';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { expect, it } from 'vitest';
import { nameFor } from './place-names.ts';
import { createWorld } from './world.ts';

const { regions } = createWorld({ seed: 1, civilisations: 1 }, loadGameData(gameData), testMap());

it('always finds another name, and one that fits the land', () => {
  const dry = regions.find(({ rivers }) => rivers.length === 0);
  const wet = { ...dry, rivers: [1] } as unknown as typeof dry;
  if (!dry || !wet) throw new Error('no land');
  expect(nameFor(wet, new Set())).toBe('Riverbend');
  const taken = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const name = nameFor(dry, taken);
    expect(name).not.toMatch(/River|Willow/);
    expect(taken.has(name)).toBe(false);
    taken.add(name);
  }
});
