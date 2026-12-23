import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { distance } from '@alive/hex';
import { isWater } from '@alive/mapgen';
import type { Region } from '@alive/sim';
import { hashWorld, step, TICKS_PER_DAY } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { compile } from './catalogue.ts';
import { measure } from './measure.ts';
import { quickHash } from './quick-hash.ts';
import { standIns } from './rules/index.ts';
import { findWay } from './rules/movers.ts';
import { asWorld, LAND_PER_SETTLEMENT, makeTestGame } from './test-world.ts';

const data = loadGameData(gameData);
const catalogue = compile(data);
const isLand = (region: Region): boolean => !isWater(region);

function played(land: number, civs: number, days: number) {
  const game = makeTestGame(land, civs, data, catalogue);
  const systems = standIns(game, catalogue);
  for (let i = 0; i < days * TICKS_PER_DAY; i++) step(asWorld(game.world), data, [], systems);
  return game;
}

describe('the test world', () => {
  it.each([
    [80, 2],
    [450, 8],
    [3250, 7],
  ])('has exactly %i land regions and %i civilisations', (land, civs) => {
    const { world } = makeTestGame(land, civs, data, catalogue);
    expect(world.regions.filter(isLand)).toHaveLength(land);
    expect(world.civilisations).toHaveLength(civs);
    const places = world.settlements.filter((settlement) => settlement.civ >= 0);
    expect(places).toHaveLength(Math.max(civs, Math.round(land / LAND_PER_SETTLEMENT)));
    for (const civ of world.civilisations) {
      expect(places.some((place) => place.civ === civ.id && place.tier === 3)).toBe(true);
    }
  });

  it('is as large as mockup 0.2: 100 by 68 regions', () => {
    expect(makeTestGame(3250, 7, data, catalogue).ground.size).toEqual({ cols: 100, rows: 68 });
  });

  it('stays a full late game while it runs, so the measured work is real', () => {
    const { world } = played(450, 8, 60);
    const land = world.regions.filter(isLand);
    expect(land.filter((region) => region.owner !== null).length).toBeGreaterThan(
      land.length * 0.7,
    );
    expect(world.movers.some((mover) => mover.route.length > 10)).toBe(true);
    const amounts = world.stores.flatMap((store) => store.amounts);
    expect(amounts.filter((amount) => amount > 0).length).toBeGreaterThan(amounts.length * 0.6);
    expect(world.civilisations.every((civ) => civ.reasons.length === 40)).toBe(true);
  });

  it('gives the same result every time, on every computer', () => {
    const { world } = played(200, 4, 10);
    // hashWorld also refuses fractions and unsorted tables.
    expect(hashWorld(asWorld(world))).toBe('152a220c17d6a0fd');
  });
});

it('finds a way of touching regions between two places', () => {
  const { ground } = makeTestGame(450, 4, data, catalogue);
  const way = findWay(ground, 3, ground.cells.length - 4);
  expect(way[0]).toBe(3);
  expect(way.at(-1)).toBe(ground.cells.length - 4);
  way.slice(1).forEach((id, i) => {
    const [from, to] = [ground.cells[way[i] ?? 0], ground.cells[id]];
    expect(from && to && distance(from, to)).toBe(1);
  });
});

it('the quick fingerprint notices any change', () => {
  const { world } = makeTestGame(80, 2, data, catalogue);
  const before = quickHash(world);
  expect(quickHash(structuredClone(world))).toBe(before);
  const region = world.regions.at(-1);
  if (region) region.owner = 1;
  expect(quickHash(world)).not.toBe(before);
});

it('measures with the clock it is given', () => {
  let time = 0;
  const game = makeTestGame(80, 2, data, catalogue);
  const result = measure(game, catalogue, () => time++, { warmUpDays: 1, days: 2 });
  // The clock moves on by one each time it is read.
  expect(result.averageTick).toBe(1);
  expect(result.worstTick).toBe(1);
  expect(Object.keys(result.systems)).toHaveLength(15);
});
