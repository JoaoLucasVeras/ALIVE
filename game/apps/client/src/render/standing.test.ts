import { Mesh, Texture } from 'pixi.js';
import type { Container } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { Camera } from './camera.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';
import type { Atlas } from './sprites/atlas.ts';
import { SPRITE_NAMES } from './sprites/catalogue.ts';
import { Standing } from './standing.ts';
import { wholeLand } from './whole-land.ts';

const world = wholeLand(7, { size: 'small' });
const atlas: Atlas = {
  textures: Object.fromEntries(
    SPRITE_NAMES.map((name) => [name, Texture.WHITE]),
  ) as unknown as Atlas['textures'],
  whole: Texture.WHITE,
  paint: () => undefined,
};
function look(zoom: number, x = 2000, y = 2000): Camera {
  const camera = new Camera({ left: 0, top: 0, right: 1e6, bottom: 1e6 });
  camera.resize(1280, 800);
  camera.zoomTo(zoom);
  camera.lookAt(x, y);
  return camera;
}
function shown(zoom: number, map = world): Standing {
  const standing = new Standing(map, atlas);
  const camera = look(zoom);
  standing.showLevel(camera.level);
  standing.follow(camera);
  return standing;
}
/** The drawings on the screen, one for each piece. */
const drawn = (standing: Standing): Container[] =>
  standing.root.children
    .filter(({ visible }) => visible)
    .flatMap(({ children }) => children.filter(({ visible }) => visible));
const things = (standing: Standing): number =>
  drawn(standing)
    .flatMap(({ children }) => children)
    .filter((child) => child instanceof Mesh)
    .reduce((sum, mesh) => sum + (mesh as Mesh).geometry.indexBuffer.data.length / 6, 0);
/** Takes in a newer map, and draws all that changed. */
function renew(standing: Standing, map: SampleMap): number {
  let pieces = 0;
  standing.update(map);
  while (standing.redrawNext()) pieces += 1;
  return pieces;
}
const cut = (map: SampleMap, wood: number): SampleMap => ({
  ...map,
  regions: map.regions.map((r): SampleRegion => (r.terrain === 'forest' ? { ...r, wood } : r)),
});

describe('what stands on the land, on the screen', () => {
  it('is only made for pieces that were seen', () => {
    const standing = shown(1.5);
    const { children } = standing.root;
    expect(children.some(({ visible }) => visible)).toBe(true);
    for (const piece of children) expect(piece.children.length > 0).toBe(piece.visible);
  });

  it('changes with the zoom level, and is not made twice', () => {
    const standing = shown(0.9);
    const near = drawn(standing);
    const camera = look(0.42);
    standing.showLevel('Strategic');
    standing.follow(camera);
    for (const each of near) expect(each.visible).toBe(false);
    standing.showLevel('Regional');
    standing.follow(look(0.9));
    expect(drawn(standing)).toEqual(near);
  });

  it('has grass only from close by', () => {
    const near = new Standing(world, atlas);
    near.showLevel('Regional');
    near.follow(look(1.4));
    const close = new Standing(world, atlas);
    close.showLevel('Close');
    close.follow(look(1.4));
    expect(things(close)).toBeGreaterThan(things(near));
  });

  it('is drawn again when a forest gets thinner, but not for a little wood', () => {
    const standing = shown(0.9, cut(world, 1));
    const before = drawn(standing);
    const full = things(standing);
    renew(standing, cut(world, 0.99));
    standing.follow(look(0.9));
    expect(drawn(standing)).toEqual(before);
    renew(standing, cut(world, 0.3));
    standing.follow(look(0.9));
    expect(things(standing)).toBeLessThan(full);
    renew(standing, cut(world, 1));
    standing.follow(look(0.9));
    expect(things(standing)).toBe(full);
  });

  it('appears on land that is discovered', () => {
    const hidden = world.regions.map(({ cell }) => ({
      cell,
      owner: undefined,
      fog: 'hidden' as const,
    }));
    const standing = shown(0.9, { ...world, regions: hidden });
    expect(things(standing)).toBe(0);
    renew(standing, world);
    standing.follow(look(0.9));
    expect(things(standing)).toBe(things(shown(0.9)));
  });

  it('makes room for a new home, one piece at a time', () => {
    const standing = shown(0.9);
    const before = things(standing);
    const pieces = drawn(standing).length;
    const homes = world.regions
      .filter(({ terrain, cell }) => terrain === 'forest' && cell.col > 18 && cell.row > 18)
      .slice(0, 1)
      .map(({ cell }) => ({
        ...{ id: 1, name: 'Oakridge', civ: 0, tier: 'camp' as const, people: 10, regions: 1 },
        ...{ cell, buildings: [], first: false },
      }));
    expect(homes).toHaveLength(1);
    expect(renew(standing, { ...world, homes })).toBeLessThanOrEqual(4);
    expect(drawn(standing)).toHaveLength(pieces);
    expect(renew(standing, { ...world, homes })).toBe(0);
    renew(standing, world);
    standing.follow(look(0.9));
    expect(things(standing)).toBe(before);
  });

  it('moves waves', () => {
    const wet = world.regions.map((r): SampleRegion => ({ ...r, terrain: 'water', patches: [] }));
    const standing = shown(1.8, { ...world, regions: wet });
    const wave = drawn(standing)[0]?.children[0];
    const before = wave?.y;
    standing.animate(0.7);
    expect(wave?.y).not.toBe(before);
  });
});
