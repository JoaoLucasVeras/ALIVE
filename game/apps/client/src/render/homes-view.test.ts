import type { Container } from 'pixi.js';
import { Texture } from 'pixi.js';
import { expect, it } from 'vitest';
import { Camera } from './camera.ts';
import { HomesView } from './homes-view.ts';
import { centre } from './map-units.ts';
import type { MapHome, SampleMap } from './sample-map.ts';
import { campMap } from './sample-map.ts';
import type { Atlas } from './sprites/atlas.ts';
import { SPRITE_NAMES } from './sprites/catalogue.ts';

const atlas: Atlas = {
  textures: Object.fromEntries(
    SPRITE_NAMES.map((name) => [name, Texture.WHITE]),
  ) as unknown as Atlas['textures'],
  whole: Texture.WHITE,
  paint: () => undefined,
};
const home = (id: number, col: number, people = 10): MapHome => ({
  ...{
    id,
    name: `Home ${id}`,
    civ: 0,
    tier: 'camp',
    people,
    regions: 1,
    first: id === 0,
    buildings: [],
  },
  cell: { col, row: 6 },
});
const mapOf = (...homes: MapHome[]): SampleMap => ({
  ...campMap(),
  size: { cols: 40, rows: 12 },
  homes,
});
function look(zoom: number, col: number): Camera {
  const camera = new Camera({ left: -1e6, top: -1e6, right: 1e6, bottom: 1e6 });
  camera.resize(400, 400);
  camera.zoomTo(zoom);
  const { x, y } = centre({ col, row: 6 });
  camera.lookAt(x, y);
  return camera;
}

it('draws only homes that came or moved', () => {
  const view = new HomesView(mapOf(home(0, 2), home(1, 5)), atlas);
  const [first, second] = view.root.children;
  view.update(mapOf(home(0, 2, 11), home(1, 6), home(2, 9)));
  expect(view.root.children).toHaveLength(3);
  expect(view.root.children[0]).toBe(first);
  expect(view.root.children).not.toContain(second);
  view.update(mapOf(home(0, 2)));
  expect(view.root.children).toEqual([first]);
});

it('adds a new building and leaves those that stand there alone', () => {
  const built = (...buildings: string[]): SampleMap =>
    // The whole of the mockup's land, where both have room.
    ({
      ...campMap(),
      homes: [home(0, 5), home(1, 10)].map((each) => ({ ...each, buildings })),
    });
  const view = new HomesView(built('house'), atlas);
  const all = (): Container[] =>
    view.root.children.flatMap((place) => [
      ...place.children,
      ...place.children.flatMap(({ children }) => children),
    ]);
  const before = all();
  view.update(built('house', 'storehouse'));
  view.keepUp();
  expect(all()).toHaveLength(before.length + 2);
  for (const sprite of before) expect(all()).toContain(sprite);
  view.update(built('house', 'storehouse'));
  expect(all()).toHaveLength(before.length + 2);
});

it('shows the homes on the screen, and none from farthest away', () => {
  const view = new HomesView(mapOf(home(0, 2), home(1, 30)), atlas);
  view.follow(look(1.5, 2));
  expect(view.root.children.map(({ visible }) => visible)).toEqual([true, false]);
  view.follow(look(1.5, 30));
  expect(view.root.children.map(({ visible }) => visible)).toEqual([false, true]);
  view.follow(look(0.42, 2));
  expect(view.root.alpha).toBe(1);
  view.follow(look(0.3, 2));
  expect(view.root.alpha).toBeGreaterThan(0);
  expect(view.root.alpha).toBeLessThan(1);
});
