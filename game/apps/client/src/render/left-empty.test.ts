import { cellAt, cellToId, neighbours } from '@alive/hex';
import { Container, Sprite, Texture } from 'pixi.js';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Built } from './built.ts';
import { HearthSmoke } from './hearth-smoke.ts';
import { centre, HEX_UNITS } from './map-units.ts';
import { measureRivers } from './near-rivers.ts';
import { Overgrown, plantsIn } from './overgrown.ts';
import { PlaceFloors } from './place-floors.ts';
import { GroundPalette } from './ground-palette.ts';
import { PlaceGround } from './place-ground.ts';
import { riverLines } from './rivers.ts';
import type { MapHome, SampleMap } from './sample-map.ts';
import { layoutOf } from './settlement-layout.ts';
import type { Atlas } from './sprites/atlas.ts';
import { BLANK_ATLAS } from './sprites/blank-atlas.ts';
import { SPRITE_NAMES } from './sprites/catalogue.ts';
import { Pen } from './sprites/pen.ts';
import { drawInSeason } from './sprites/seasonal.ts';
import { wholeLand } from './whole-land.ts';
import { THEMES } from '../theme.ts';

/** Here every drawing is a texture of its own, so that a test can tell them apart. */
const atlas: Atlas = {
  ...BLANK_ATLAS,
  textures: Object.fromEntries(
    SPRITE_NAMES.map((name) => [
      name,
      new Texture({ source: Texture.WHITE.source, label: name, dynamic: true }),
    ]),
  ) as unknown as Atlas['textures'],
};
const houses = (count: number): string[] => new Array<string>(count).fill('house');
const BUILDINGS = [...houses(24), ...houses(14)];
/** More than anything takes that changes here. */
const LONG = 30;

let land: SampleMap;
let lived: MapHome;
let empty: MapHome;
const mapOf = (home: MapHome): SampleMap => ({ ...land, homes: [home] });
beforeAll(() => {
  land = wholeLand(7, { size: 'small' });
  const isPlain = (cell: { col: number; row: number }): boolean =>
    land.regions[cellToId(land.size, cell)]?.terrain === 'plains';
  const region = land.regions.find(
    ({ cell }) =>
      cell.col > 2 &&
      cell.row > 2 &&
      cell.col < land.size.cols - 3 &&
      cell.row < land.size.rows - 3 &&
      [cell, ...neighbours(cell)].every(isPlain),
  );
  const next = region && neighbours(region.cell)[0];
  if (!region || !next) throw new Error('No open plains');
  lived = {
    ...{ id: 1, name: 'Oakridge', civ: 0, tier: 'village', people: 180, regions: 2, first: false },
    ...{ cell: region.cell, buildings: BUILDINGS, more: [{ cell: next, after: 24 }] },
  };
  empty = { ...lived, people: 80, empty: 1 };
});

const spritesIn = (root: Container): Sprite[] =>
  root.children.flatMap((child) => [
    ...(child instanceof Sprite ? [child] : []),
    ...spritesIn(child),
  ]);
const count = (root: Container, name: string): number =>
  spritesIn(root).filter(({ texture, alpha }) => texture.label === name && alpha === 1).length;

describe('houses where nobody lives', () => {
  it('are closed one after another, and open again when people come back', () => {
    const root = new Container();
    const built = new Built(() => root, atlas);
    const layout = layoutOf(lived, mapOf(lived));
    const there = layout.buildings.filter(({ on }) => on === 1).length;
    expect(there).toBeGreaterThan(5);
    built.show(layout, []);
    built.keepUp();
    expect([count(root, 'hut'), count(root, 'hutLeft')]).toEqual([38, 0]);
    built.show(layout, [], 1);
    built.animate(1);
    expect(count(root, 'hut')).toBeGreaterThan(38 - there);
    for (let i = 0; i < LONG * 10; i++) built.animate(0.1);
    expect([count(root, 'hut'), count(root, 'hutLeft')]).toEqual([38 - there, there]);
    built.show(layout, []);
    for (let i = 0; i < LONG * 10; i++) built.animate(0.1);
    expect([count(root, 'hut'), count(root, 'hutLeft')]).toEqual([38, 0]);
  });

  it('look so from the start in a game that was loaded', () => {
    const root = new Container();
    const built = new Built(() => root, atlas);
    const layout = layoutOf(empty, mapOf(empty));
    built.show(layout, [], 1);
    built.keepUp();
    expect(count(root, 'hutLeft')).toBe(layout.buildings.filter(({ on }) => on === 1).length);
  });

  it('have no smoke, and nobody goes home there', () => {
    const smokeOf = (home: MapHome): number =>
      new HearthSmoke(new PlaceGround(home, mapOf(home)), atlas).root.children.length;
    const there = layoutOf(lived, mapOf(lived)).buildings.filter(({ on }) => on === 1).length;
    expect(smokeOf(lived) - smokeOf(empty)).toBe(3 * there);
    const { homes } = new PlaceGround(empty, mapOf(empty));
    expect(homes.length).toBeGreaterThan(0);
    expect(homes.every(({ on }) => on === 0)).toBe(true);
  });
});

describe('what grows there', () => {
  it('stands on that land, off rivers, houses and fields', () => {
    const map = mapOf(empty);
    const plants = plantsIn(empty, 1, map);
    expect(plants.length).toBeGreaterThan(5);
    expect(plantsIn({ ...empty, buildings: [...BUILDINGS] }, 1, map)).toEqual(plants);
    const toRiver = measureRivers(riverLines(map));
    const fire = centre(empty.cell);
    const { buildings } = layoutOf(empty, map);
    for (const at of plants) {
      const cell = cellAt({ x: at.x * HEX_UNITS, y: at.y * HEX_UNITS });
      expect(cell).toEqual(empty.more?.[0]?.cell);
      expect(toRiver(at)).toBeGreaterThanOrEqual(9);
      for (const { x, y } of buildings)
        expect(Math.hypot(at.x - fire.x - x, at.y - fire.y - y)).toBeGreaterThan(8);
    }
  });

  it('grows slowly, stays while the place builds on, and goes when people come back', () => {
    const wild = new Overgrown(mapOf(lived), atlas);
    expect(spritesIn(wild.root)).toHaveLength(0);
    wild.update(mapOf(empty));
    const sizes = (): number[] => spritesIn(wild.root).map(({ scale }) => scale.x);
    expect(Math.max(...sizes())).toBe(0);
    wild.animate(3);
    expect(Math.max(...sizes())).toBeGreaterThan(0);
    expect(Math.min(...sizes())).toBe(0);
    wild.animate(LONG);
    expect(Math.min(...sizes())).toBeGreaterThan(0);
    const before = spritesIn(wild.root);
    wild.update(mapOf({ ...empty, people: 79 }));
    expect(spritesIn(wild.root)).toEqual(before);
    wild.update(mapOf(lived));
    wild.animate(3);
    expect(spritesIn(wild.root).length).toBeGreaterThan(0);
    wild.animate(LONG);
    expect(spritesIn(wild.root)).toHaveLength(0);
  });

  it('covers the trodden ground, which comes back with the people', () => {
    const floors = new PlaceFloors(mapOf(lived), new GroundPalette(THEMES.light));
    const wide = (): number => Math.max(...floors.root.children.map(({ width }) => width));
    const all = wide();
    floors.update(mapOf(empty));
    floors.keepUp();
    expect(floors.root.children).toHaveLength(1);
    expect(wide()).toBeLessThan(all);
    floors.update(mapOf(lived));
    floors.keepUp();
    expect(wide()).toBe(all);
  });
});

it('keeps to the colours of its theme, in any season', () => {
  vi.stubGlobal('Path2D', Object);
  for (const theme of ['light', 'dark'] as const) {
    for (const season of [0, 1, 2, 3] as const) {
      const inks = new Set<string>();
      const ignore = (): undefined => undefined;
      const c = new Proxy({} as Record<string, unknown>, {
        get: () => ignore,
        set: (_, key, value) => {
          if (key === 'fillStyle' || key === 'strokeStyle') inks.add(String(value));
          return true;
        },
      });
      const pen = new Pen(c as unknown as Pen['c'], THEMES[theme]);
      drawInSeason(pen, 'hutLeft', season, theme);
      expect(inks.has(theme === 'dark' ? '#6a6350' : '#a89a78')).toBe(true);
      expect(inks.has(theme === 'dark' ? '#a89a78' : '#6a6350')).toBe(false);
    }
  }
});
