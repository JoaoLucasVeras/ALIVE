import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { testMap } from '@alive/mapgen';
import { describe, expect, it } from 'vitest';
import { hashWorld } from './hash-world.ts';
import { buildRoad, cutRoad, roadNetworks } from './roads.ts';
import { createSettlement } from './settlement.ts';
import { createWorld } from './world.ts';

const data = loadGameData(gameData);
const newWorld = () => createWorld({ seed: 1, civilisations: 1 }, data, testMap());

describe('roads', () => {
  it('are the same from both ends, once each, and in order whatever comes first', () => {
    const world = newWorld();
    buildRoad(world, 47, 46);
    buildRoad(world, 45, 46);
    buildRoad(world, 46, 45);
    expect(world.roads.map(({ from, to }) => [from, to])).toEqual([
      [45, 46],
      [46, 47],
    ]);
    const other = newWorld();
    buildRoad(other, 46, 45);
    buildRoad(other, 46, 47);
    expect(hashWorld(other)).toBe(hashWorld(world));
    expect(hashWorld(other)).not.toBe(hashWorld(newWorld()));
  });

  it('have an id of their own in every direction', () => {
    const world = newWorld();
    for (const to of [45, 47, 32, 33, 60, 61]) buildRoad(world, 46, to);
    expect(new Set(world.roads.map(({ id }) => id)).size).toBe(6);
  });

  it('can be cut, once', () => {
    const world = newWorld();
    buildRoad(world, 45, 46);
    expect(cutRoad(world, 46, 45)).toBe(true);
    expect(cutRoad(world, 46, 45)).toBe(false);
    expect(world.roads).toEqual([]);
  });

  it('only join land regions that touch', () => {
    const world = newWorld();
    expect(() => buildRoad(world, 45, 47)).toThrow('do not touch');
    expect(() => buildRoad(world, 0, 1)).toThrow('water');
    expect(() => buildRoad(world, 45, 9999)).toThrow(RangeError);
  });
});

describe('what roads join', () => {
  it('is everything along them, whatever order they were laid in', () => {
    const world = newWorld();
    for (const [a, b] of [
      [47, 48],
      [45, 46],
      [46, 47],
      [59, 60],
    ] as const)
      buildRoad(world, a, b);
    const network = roadNetworks(world);
    expect(new Set([45, 46, 47, 48].map(network)).size).toBe(1);
    expect(network(59)).toBe(network(60));
    expect(network(59)).not.toBe(network(45));
    expect(network(44)).toBe(44);
  });

  it('goes on through a place that covers several regions', () => {
    const world = newWorld();
    buildRoad(world, 45, 46);
    buildRoad(world, 47, 48);
    expect(roadNetworks(world)(45)).not.toBe(roadNetworks(world)(48));
    world.settlements.push({ ...createSettlement(0, 0, 46), regions: [46, 47] });
    expect(roadNetworks(world)(45)).toBe(roadNetworks(world)(48));
  });
});
