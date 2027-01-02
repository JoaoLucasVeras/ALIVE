import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { cellToId } from '@alive/hex';
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { fx } from './fx.ts';
import { heldWell, placesOf, placesTooFar } from './places.ts';
import { createSettlement } from './settlement.ts';
import { createStore, putIn } from './store.ts';
import { updatePopulation } from './systems/population.ts';
import { createWorld } from './world.ts';

const data = loadGameData(gameData);
function places(...cols: number[]) {
  const world = createWorld({ seed: 1, civilisations: 1 }, data, testMap());
  cols.forEach((col, id) => {
    const region = cellToId(world.size, { col, row: 4 });
    const store = createStore(id);
    putIn(store, 'berries', fx(100));
    world.stores.push(store);
    world.settlements.push({
      ...createSettlement(id, 0, region),
      ...{ people: fx(10), store: id, buildings: ['house'], foodGroups: ['extras'] },
    });
  });
  return world;
}

describe('the places a people holds', () => {
  it('are two for a band, and more for each later stage', () => {
    const stages = ['band', 'tribe', 'chiefdom', 'kingdom', 'empire'] as const;
    expect(stages.map((stage) => heldWell({ stage }, data))).toEqual([2, 5, 10, 20, 20]);
  });

  it('are too far when there are more, the furthest from the first home first', () => {
    expect([...placesTooFar(places(1, 5), data)]).toEqual([]);
    expect([...placesTooFar(places(1, 7, 4), data)]).toEqual([1]);
    const grown = places(1, 7, 4);
    if (grown.civilisations[0]) grown.civilisations[0].stage = 'tribe';
    expect([...placesTooFar(grown, data)]).toEqual([]);
  });

  it('do not count where nobody lives any more', () => {
    const world = places(1, 7, 4);
    if (world.settlements[2]) world.settlements[2].people = fx(0);
    expect(placesOf(world, 0).map(({ id }) => id)).toEqual([0, 1]);
    expect(placesTooFar(world, data).size).toBe(0);
  });

  it('grow half as fast when they are too far', () => {
    const world = places(1, 7, 4);
    updatePopulation(world, data);
    const born = world.settlements.map(({ people }) => people - fx(10));
    expect(born[0]).toBeGreaterThan(0);
    expect(born[2]).toBe(born[0]);
    expect(Math.abs((born[1] ?? 0) * 2 - (born[0] ?? 0))).toBeLessThanOrEqual(1);
  });
});
