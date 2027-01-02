import { cellToId } from '@alive/hex';
import type { Hardship } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { THEMES } from '../theme.ts';
import { HardLand } from './hard-land.ts';
import { hardMomentAt } from './hard-times.ts';
import { centre } from './map-units.ts';
import { keepRivers, riverLines } from './rivers.ts';
import { courseOf, stretchesOf } from './river-course.ts';
import type { MapHome, SampleMap, SampleRegion } from './sample-map.ts';
import { BLANK_ATLAS } from './sprites/blank-atlas.ts';
import { SPRITE_NAMES } from './sprites/catalogue.ts';
import { inHardTimes } from './sprites/hard-times.ts';
import { wholeLand } from './whole-land.ts';

const DROUGHT: Hardship = { kind: 'drought', starts: 90, ends: 105 };
const FLOOD: Hardship = { kind: 'flood', starts: 70, ends: 78 };
const world = wholeLand(13, { size: 'small' });
const byRiver = (region: SampleRegion): boolean =>
  region.terrain !== 'water' && (region.rivers ?? []).length > 0;

function hit(hard: Hardship, fits: (region: SampleRegion) => boolean, homes: MapHome[] = []) {
  const map: SampleMap = {
    ...world,
    homes,
    regions: world.regions.map((region) => (fits(region) ? { ...region, hard } : region)),
  };
  keepRivers(world, map);
  return map;
}

describe('how a drought and a flood show', () => {
  it('not at all before the warning, and not once the land is as before', () => {
    const nothing = { dry: 0, level: 0, soil: 0, sprouts: false };
    for (const hard of [DROUGHT, FLOOD]) {
      expect(hardMomentAt(hard, hard.starts - 5)).toEqual(nothing);
      expect(hardMomentAt(hard, hard.ends + 60)).toEqual(nothing);
    }
  });

  it('a drought grows until it is at its worst, and goes within days of the rain', () => {
    const dry = (day: number): number => hardMomentAt(DROUGHT, day).dry;
    expect([dry(90), dry(95), dry(105), dry(110)]).toEqual([0.34, 1, 1, 0]);
  });

  it('a flood rises, falls and leaves soil that fades over a year', () => {
    const at = (day: number) => hardMomentAt(FLOOD, day);
    expect([at(70).level, at(72).level, at(76).level]).toEqual([0.42, 1, 1]);
    expect([at(77.5).soil, at(77.5).level < 1]).toEqual([0, true]);
    expect(at(80)).toMatchObject({ level: 0, soil: 1, sprouts: true });
    expect(at(100).soil).toBeLessThan(0.45);
    // No young green in autumn and winter.
    expect(at(95)).toMatchObject({ sprouts: false });
  });
});

describe('the land of a drought or flood', () => {
  it('a plant dries only in dry land, and comes back', () => {
    const dry = new Set(world.regions.filter(({ terrain }) => terrain === 'forest').slice(0, 9));
    const land = new HardLand(
      hit(DROUGHT, (region) => dry.has(region)),
      BLANK_ATLAS,
      THEMES.light,
    );
    const [inside] = [...dry].map(({ cell }) => centre(cell));
    const outside = world.regions.find((region) => region.terrain === 'plains');
    if (!inside || !outside) throw new Error('no such land');
    land.showDay(80);
    expect(land.look('leafyA', inside)).toBe('leafyA');
    land.showDay(100);
    expect(land.look('leafyA', inside)).toBe('dry:leafyA');
    expect(land.look('warm:field', inside)).toBe('dry:field');
    expect(land.look('tent', inside)).toBe('tent');
    expect(land.look('leafyA', centre(outside.cell))).toBe('leafyA');
    land.showDay(111);
    expect(land.look('leafyA', inside)).toBe('leafyA');
  });

  it('tells which plants to draw anew, and only when they look different', () => {
    const land = new HardLand(hit(DROUGHT, byRiver), BLANK_ATLAS, THEMES.light);
    land.showDay(80);
    land.takeChanged();
    land.showDay(81);
    expect(land.takeChanged().size).toBe(0);
    land.showDay(92);
    expect(land.takeChanged().size).toBe(world.regions.filter(byRiver).length);
    land.showDay(92.01);
    expect(land.takeChanged().size).toBe(0);
  });

  it('water covers the banks, and never the fire of a camp', () => {
    const region = world.regions.find(byRiver);
    if (!region) throw new Error('no river');
    const home: MapHome = {
      ...{ id: 0, name: 'Ashvale', civ: 0, tier: 'camp', people: 10 },
      ...{ cell: region.cell, regions: 1, first: true, buildings: [] },
    };
    const map = hit(FLOOD, byRiver, [home]);
    const land = new HardLand(map, BLANK_ATLAS, THEMES.light);
    land.showDay(60);
    expect(land.flooded).toBeUndefined();
    land.showDay(74);
    const onRiver = riverLines(map).flatMap(courseOf);
    const wet = onRiver.filter((at) => land.flooded?.(at));
    expect(wet.length).toBeGreaterThan(onRiver.length * 0.7);
    const fire = centre(region.cell);
    expect(land.flooded?.(fire)).toBe(false);
    const [at] = wet;
    expect(at && land.look('grass', at)).toBe('wet:grass');
    land.showDay(80);
    expect(land.flooded).toBeUndefined();
    expect(at && land.look('grass', at)).toBe('rich:grass');
  });

  it('keeps the same answer about water until it has risen or fallen', () => {
    const land = new HardLand(hit(FLOOD, byRiver), BLANK_ATLAS, THEMES.light);
    land.showDay(74);
    const before = land.flooded;
    land.showDay(74.5);
    expect(land.flooded).toBe(before);
    land.showDay(77.5);
    expect(land.flooded).not.toBe(before);
  });

  it('goes when it is no longer on the map', () => {
    const map = hit(FLOOD, byRiver);
    const land = new HardLand(map, BLANK_ATLAS, THEMES.light);
    land.showDay(74);
    expect(land.over.children).toHaveLength(1);
    const calm = { ...world };
    keepRivers(world, calm);
    land.takeChanged();
    land.update(calm);
    expect(land.over.children).toHaveLength(0);
    expect(land.flooded).toBeUndefined();
    const id = cellToId(map.size, world.regions.find(byRiver)?.cell ?? { col: 0, row: 0 });
    expect([...land.takeChanged()]).toContain(map.regions[id]);
  });
});

it('every drawing of a hard time is in the atlas', () => {
  for (const name of SPRITE_NAMES)
    for (const how of ['dry', 'wet', 'rich'] as const)
      expect(SPRITE_NAMES).toContain(inHardTimes(name, how));
});

it('cuts a river where the land beside it is not hit', () => {
  expect(stretchesOf([1, 2, 3, 9, 4, 5, 9, 6], (n) => n < 9)).toEqual([
    [1, 2, 3],
    [4, 5],
  ]);
});
