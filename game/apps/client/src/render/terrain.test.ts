import { cellToId } from '@alive/hex';
import type { Graphics } from 'pixi.js';
import { Container } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { THEMES } from '../theme.ts';
import { GroundPalette } from './ground-palette.ts';
import { Camera } from './camera.ts';
import { centre, HEX_WIDTH, RADIUS } from './map-units.ts';
import { cutIntoPieces, isOnScreen } from './pieces.ts';
import type { SampleMap } from './sample-map.ts';
import { campMap } from './sample-map.ts';
import { Terrain } from './terrain.ts';
import { wholeLand } from './whole-land.ts';

const world = wholeLand(7, { size: 'small' });
const change = (map: SampleMap, id: number, terrain: 'hills' | 'desert'): SampleMap => ({
  ...map,
  regions: map.regions.map((region, i) => (i === id ? { ...region, terrain } : region)),
});
const layer = (terrain: Terrain, index: number): Graphics[] =>
  terrain.root.children[index]?.children as Graphics[];
/** The layers from back to front: water, two bands, ground, patches, rivers, their shine, roads. */
const [WATER, WIDE_BAND, , GROUND, PATCHES, RIVERS] = [0, 1, 2, 3, 4, 5];

function camera(zoom: number, x = 2000, y = 2000): Camera {
  const all = new Camera({ left: 0, top: 0, right: 1e6, bottom: 1e6 });
  all.resize(1280, 800);
  all.zoomTo(zoom);
  all.lookAt(x, y);
  return all;
}

describe('pieces of a map', () => {
  it('hold every region once, inside their box', () => {
    const pieces = cutIntoPieces(world.regions, { cols: 18, rows: 12 });
    expect(pieces.flatMap(({ regions }) => regions)).toHaveLength(world.regions.length);
    for (const { regions, left, top, right, bottom } of pieces) {
      for (const { cell } of regions) {
        const { x, y } = centre(cell);
        expect(x - HEX_WIDTH / 2).toBeGreaterThan(left);
        expect(x + HEX_WIDTH / 2).toBeLessThan(right);
        expect(y - RADIUS).toBeGreaterThan(top);
        expect(y + RADIUS).toBeLessThan(bottom);
      }
    }
  });

  it('are on the screen when any of them is', () => {
    const box = { left: 0, top: 0, right: 100, bottom: 100 };
    const view = { x: 500, y: 50, zoom: 1, width: 801, height: 100 };
    expect(isOnScreen(box, view)).toBe(true);
    expect(isOnScreen(box, { ...view, width: 799 })).toBe(false);
    expect(isOnScreen(box, { ...view, width: 799 }, 10)).toBe(true);
    // Zoomed in, the same screen shows less land.
    expect(isOnScreen(box, { ...view, zoom: 2 })).toBe(false);
  });
});

describe('the drawn land', () => {
  it('shows only the pieces and rivers on the screen', () => {
    const terrain = new Terrain(world, THEMES.light, new GroundPalette(THEMES.light));
    for (const zoom of [0.6, 1, 2.6]) {
      terrain.follow(camera(zoom));
      const shown = layer(terrain, GROUND).filter(({ visible }) => visible).length;
      expect(shown).toBeGreaterThan(0);
      expect(shown).toBeLessThan(layer(terrain, GROUND).length);
      expect(layer(terrain, RIVERS).some(({ visible }) => !visible)).toBe(true);
    }
  });

  it('shows coast bands from far away, and patches from nearer', () => {
    const terrain = new Terrain(world, THEMES.light, new GroundPalette(THEMES.light));
    const { children } = terrain.root;
    const seen = (zoom: number): unknown[] => {
      terrain.follow(camera(zoom));
      return [children[WIDE_BAND]?.visible, children[PATCHES]?.visible];
    };
    expect(seen(0.42)).toEqual([true, false]);
    expect(seen(0.65)).toEqual([true, true]);
    expect(seen(0.9)).toEqual([false, true]);
  });

  it('draws only the pieces that changed again', () => {
    const terrain = new Terrain(world, THEMES.light, new GroundPalette(THEMES.light));
    const at = { col: 27, row: 18 }; // the middle of a piece
    const id = cellToId(world.size, at);
    const before = layer(terrain, GROUND).map(({ context }) => context.uid);
    const drawnNow = (): unknown[] =>
      layer(terrain, GROUND).map(({ context }) => context.instructions[0]);
    const ticks = drawnNow();
    const other = world.regions[id]?.terrain === 'hills' ? 'desert' : 'hills';
    terrain.update(change(world, id, other));
    // Nothing is drawn until the map asks for it.
    expect(drawnNow()).toEqual(ticks);
    expect(terrain.redrawNext()).toBe(true);
    expect(terrain.redrawNext()).toBe(false);
    const after = drawnNow();
    expect(layer(terrain, GROUND).map(({ context }) => context.uid)).toEqual(before);
    expect(after.filter((first, i) => first !== ticks[i])).toHaveLength(1);
  });

  it('draws nothing again when only the fog or the owner changed', () => {
    const terrain = new Terrain(world, THEMES.light, new GroundPalette(THEMES.light));
    const first = layer(terrain, GROUND).map(({ context }) => context.instructions[0]);
    terrain.update({
      ...world,
      regions: world.regions.map((region) => ({ ...region, owner: 0, fog: 'dimmed' as const })),
    });
    expect(terrain.redrawNext()).toBe(false);
    expect(layer(terrain, GROUND).map(({ context }) => context.instructions[0])).toEqual(first);
  });

  it('draws no coast bands on the map of mockup 0.1, which has none', () => {
    const terrain = new Terrain(campMap(), THEMES.light, new GroundPalette(THEMES.light));
    expect(layer(terrain, WATER)[0]?.context.instructions).toEqual([]);
    expect(layer(terrain, WIDE_BAND)[0]?.context.instructions).toEqual([]);
    expect(terrain.root).toBeInstanceOf(Container);
  });
});
