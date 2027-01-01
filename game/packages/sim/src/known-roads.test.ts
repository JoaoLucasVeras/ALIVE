import { expect, it } from 'vitest';
import { neighbourIds } from '@alive/hex';
import { isWater } from '@alive/mapgen';
import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { knownRoads } from './known-roads.ts';
import { FOG } from './region.ts';
import { buildRoad, cutRoad } from './roads.ts';
import { createSettlement } from './settlement.ts';
import type { World } from './world.ts';
import { createWorld } from './world.ts';

const data = loadGameData(gameData);

/** Three regions of land in a row, joined by roads. Two peoples know all of it and see nothing. */
function joined(): { world: World; way: [number, number, number] } {
  const world = createWorld({ seed: 7, civilisations: 2, size: 'small' }, data);
  const isLand = (id: number): boolean => !isWater(world.regions[id] as World['regions'][number]);
  for (const { id } of world.regions) {
    const [a, b] = [id + 1, id + 2];
    const inRow =
      neighbourIds(world.size, id).includes(a) && neighbourIds(world.size, a).includes(b);
    if (!inRow || ![id, a, b].every(isLand)) continue;
    buildRoad(world, id, a);
    buildRoad(world, a, b);
    for (const at of [id, a, b]) (world.regions[at] as World['regions'][number]).fog = [1, 1];
    return { world, way: [id, a, b] };
  }
  throw new Error('No land');
}
const see = (world: World, region: number, fog: (typeof FOG)[keyof typeof FOG]): void => {
  (world.regions[region] as World['regions'][number]).fog[0] = fog;
};

it('a people knows a road that it sees today, and not one in land it only remembers', () => {
  const { world, way } = joined();
  for (const region of way) see(world, region, FOG.seen);
  expect(knownRoads(world, 0)).toEqual([]);
  see(world, way[0], FOG.visible);
  expect(knownRoads(world, 0)).toEqual([world.roads[0]]);
});

it('a people always knows the roads that lead to its own places', () => {
  const { world, way } = joined();
  for (const region of way) see(world, region, FOG.seen);
  world.settlements.push(createSettlement(0, 0, way[0]));
  expect(knownRoads(world, 0)).toEqual(world.roads);
  expect(knownRoads(world, 1)).toEqual([]);
  cutRoad(world, way[0], way[1]);
  expect(knownRoads(world, 0)).toEqual([]);
});

it('nobody knows a road in land they never saw', () => {
  const { world, way } = joined();
  see(world, way[0], FOG.visible);
  see(world, way[1], FOG.visible);
  see(world, way[2], FOG.unknown);
  world.settlements.push(createSettlement(0, 0, way[0]));
  expect(knownRoads(world, 0)).toEqual([world.roads[0]]);
});
