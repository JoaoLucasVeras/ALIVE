import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { FOG } from './region.ts';
import { createSettlement } from './settlement.ts';
import { startGame } from './start-game.ts';
import { workedLand } from './worked-land.ts';
import type { World } from './world.ts';
import { createWorld } from './world.ts';

const data = loadGameData(gameData);
/** A camp in the middle of the small test map, where everything is known. */
function camp(region = 74) {
  const world = createWorld({ seed: 1, civilisations: 2 }, data, testMap());
  for (const land of world.regions) land.fog = [FOG.visible, FOG.visible];
  const home = createSettlement(0, 0, region);
  world.settlements.push(home);
  return { world, home, land: () => workedLand(world, home, data) };
}
const at = (world: World, id: number) => {
  const region = world.regions[id];
  if (!region) throw new Error(`no region ${id}`);
  return region;
};

describe('the land a place works', () => {
  it('is its own region and what lies within two steps, the nearest first', () => {
    const { land } = camp();
    const found = land();
    expect(found[0]).toBe(74);
    // Nineteen, but one of them is a lake.
    expect(found).toHaveLength(18);
    expect(new Set(found).size).toBe(18);
    expect(found.slice(1, 7)).toContain(75);
    expect(found.slice(7)).not.toContain(73);
    expect(found).toContain(76);
    expect(found).not.toContain(77);
  });

  it('does not reach over water', () => {
    const { world, land } = camp();
    for (const id of land().slice(1, 7))
      at(world, id).mix = [{ terrain: 'sea', share: 100 }] as never;
    expect(land()).toEqual([74]);
  });

  it('leaves out land of others, under another place, and never seen', () => {
    const { world, land } = camp();
    at(world, 75).owner = 1;
    at(world, 73).owner = 0;
    world.settlements.push(createSettlement(1, 0, 76));
    at(world, 60).fog = [FOG.unknown, FOG.visible];
    const found = land();
    expect(found).toContain(73);
    for (const id of [75, 76, 60]) expect(found).not.toContain(id);
  });

  it('grows with every region that the place covers', () => {
    const { home, land } = camp();
    home.regions.push(75);
    expect(land().slice(0, 2)).toEqual([74, 75]);
    expect(land()).toContain(77);
  });

  it('has food, wood and stone at every start, as the generator promises', () => {
    for (const size of ['small', 'medium'] as const) {
      for (let seed = 1; seed <= 5; seed++) {
        const world = startGame({ seed, civilisations: 3, size }, data);
        for (const home of world.settlements) {
          const near = workedLand(world, home, data).flatMap((id) => at(world, id).resources);
          expect(near).toContain('wood');
          expect(near).toContain('stone');
          expect(near.some((id) => id === 'berries' || id === 'game')).toBe(true);
        }
      }
    }
  });
});
