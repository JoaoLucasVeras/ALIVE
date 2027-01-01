import type { Workers } from '@alive/sim';
import { Container } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { Camera } from './camera.ts';
import { Carriers } from './carriers.ts';
import { decorate } from './decoration.ts';
import { HomeLife } from './home-life.ts';
import { HomesView } from './homes-view.ts';
import { centre } from './map-units.ts';
import { PlaceGround } from './place-ground.ts';
import type { MapHome, SampleMap } from './sample-map.ts';
import { campMap } from './sample-map.ts';
import { ALWAYS_SUMMER } from './season.ts';
import { BLANK_ATLAS } from './sprites/blank-atlas.ts';
import { tradeWays } from './trade-ways.ts';

const always = (): boolean => true;
const NOBODY: ReadonlySet<number> = new Set();
const gather = (resource: string, workers: number): Workers => ({
  kind: 'gather',
  resource,
  workers,
});
const JOBS: Workers[] = [
  ...['berries', 'wood', 'game', 'fish', 'clay', 'reeds'].map((what) => gather(what, 2)),
  { kind: 'craft', recipe: 'flint_tools', workers: 1 },
  { kind: 'haul', workers: 2 },
];
const BUILDINGS = ['house', 'house', 'storehouse', 'house', 'knappers_hut'];
const home = (id: number, col: number, row: number, more: Partial<MapHome> = {}): MapHome => ({
  ...{ id, name: `Home ${id}`, civ: 0, tier: 'camp', people: 24, regions: 1 },
  ...{ cell: { col, row }, first: id === 0, buildings: BUILDINGS, jobs: JOBS, ...more },
});
const CELLS = [5, 6, 7, 8].map((col) => ({ col, row: 6 }));
const links = CELLS.slice(1).map((to, id) => ({ id, from: CELLS[id] ?? to, to }));
const mapOf = (homes: MapHome[], roads = links): SampleMap => ({
  ...campMap(),
  coastlines: true,
  homes,
  roadLinks: roads,
});
const two = [home(0, 5, 6), home(1, 8, 6)];

function liveAt(map: SampleMap, at: number): { life: HomeLife; here: PlaceGround } {
  const place = map.homes[at] as MapHome;
  const life = new HomeLife(place, map, decorate(map).near, new Container(), BLANK_ATLAS);
  return { life, here: new PlaceGround(place, map) };
}
const count = (life: HomeLife, key: string): number =>
  life.places.filter((each) => each.key === key).length;

describe('the people of a place', () => {
  it('do what the numbers say', () => {
    const map = mapOf(two, []);
    const { life } = liveAt(map, 0);
    expect(life.prepare(0, always)).toBe(true);
    life.animate(0, 0, ALWAYS_SUMMER, NOBODY);
    expect(life.places).toHaveLength(24);
    expect([count(life, 'wood'), count(life, 'flint_tools'), count(life, 'haul')]).toEqual([
      2, 1, 2,
    ]);
    expect(count(life, 'rest')).toBe(24 - 15);
  });

  it('leave those who carry along roads to the roads', () => {
    const { life } = liveAt(mapOf(two), 0);
    life.prepare(0, always);
    life.animate(0, 0, ALWAYS_SUMMER, NOBODY);
    expect(count(life, 'haul')).toBe(0);
    expect(life.places).toHaveLength(22);
  });

  it('walk on dry land, and nobody jumps', () => {
    for (const at of [0, 1]) {
      const { life, here } = liveAt(mapOf(two), at);
      life.prepare(0, always);
      life.animate(0, 0, ALWAYS_SUMMER, NOBODY);
      let before = life.places;
      for (let i = 1; i <= 900; i++) {
        life.animate(i / 10, 0.1, ALWAYS_SUMMER, NOBODY);
        life.places.forEach((now, k) => {
          const old = before[k] ?? now;
          expect(Math.hypot(now.x - old.x, now.y - old.y)).toBeLessThan(6.1);
          expect(here.toRiver(now)).toBeGreaterThan(5);
        });
        before = life.places;
      }
    }
  });

  it('walk over from where they are when they get another job', () => {
    const map = mapOf(two, []);
    const { life } = liveAt(map, 0);
    life.prepare(0, always);
    life.animate(0, 0, ALWAYS_SUMMER, NOBODY);
    const before = life.places;
    const other = home(0, 5, 6, { jobs: [gather('wood', 14)] });
    const next = { ...map, homes: [other, home(1, 8, 6)] };
    life.update(other, next);
    life.prepare(0, always);
    life.animate(0.05, 0.05, ALWAYS_SUMMER, NOBODY);
    expect(count(life, 'wood')).toBe(14);
    const far = life.places.filter(({ x, y }) =>
      before.every((old) => Math.hypot(old.x - x, old.y - y) > 3.1),
    );
    expect(far).toEqual([]);
  });

  it('are left to act out the way of life in the first camp while nobody has a job', () => {
    const { life } = liveAt(mapOf([home(0, 5, 6, { jobs: [] }), home(1, 8, 6)]), 0);
    life.prepare(0, always);
    life.animate(0, 0, ALWAYS_SUMMER, NOBODY);
    expect(life.places).toEqual([]);
  });

  it('are at home in any other place where nobody has a job', () => {
    const { life } = liveAt(mapOf([home(0, 5, 6), home(1, 8, 6, { people: 12, jobs: [] })]), 1);
    life.prepare(0, always);
    life.animate(0, 0, ALWAYS_SUMMER, NOBODY);
    expect(count(life, 'rest')).toBe(12);
  });
});

function look(zoom: number): Camera {
  const camera = new Camera({ left: -1e6, top: -1e6, right: 1e6, bottom: 1e6 });
  camera.resize(2000, 1400);
  camera.zoomTo(zoom);
  const { x, y } = centre({ col: 6, row: 6 });
  camera.lookAt(x, y);
  return camera;
}

it('shows people only from close by', () => {
  const layers = (view: HomesView): number =>
    view.root.children.flatMap((place) => place.children).length;
  const view = new HomesView(mapOf([home(0, 5, 6), home(1, 8, 6)]), BLANK_ATLAS, () => []);
  const before = layers(view);
  view.follow(look(0.9));
  expect(view.prepare(always)).toBe(true);
  expect(layers(view)).toBe(before);
  view.follow(look(1.5));
  view.prepare(always);
  expect(layers(view)).toBeGreaterThan(before + 20);
});

describe('those who carry goods', () => {
  const ready = (map: SampleMap, zoom = 0.9): Carriers => {
    const carriers = new Carriers(map, BLANK_ATLAS);
    carriers.follow(look(zoom));
    carriers.prepare(0, always);
    carriers.animate(0, 0);
    return carriers;
  };

  it('walk between places with a finished road, as many as the numbers say', () => {
    expect(ready(mapOf(two)).places).toHaveLength(4);
    expect(ready(mapOf(two, [])).places).toHaveLength(0);
    const begun = links.map((link) => ({ ...link, done: 0.5 }));
    expect(ready(mapOf(two, begun)).places).toHaveLength(0);
  });

  it('are seen from the middle, and not from far away', () => {
    expect(ready(mapOf(two), 0.9).root.visible).toBe(true);
    expect(ready(mapOf(two), 0.4).root.visible).toBe(false);
  });

  it('keep to the road and never jump, also when they get the wheel', () => {
    const map = mapOf(two);
    const carriers = ready(map);
    let before = carriers.places;
    for (let i = 1; i < 600; i++) {
      if (i === 300) {
        carriers.update({ ...map, wheel: true });
        carriers.prepare(i / 10, always);
      }
      carriers.animate(i / 10, 0.1);
      carriers.places.forEach(({ x, y }, k) => {
        const old = before[k] ?? { x, y };
        // They cross to the other side of the road when they turn back.
        expect(Math.hypot(x - old.x, y - old.y)).toBeLessThan(10);
      });
      before = carriers.places;
    }
  });

  it('go through a fork to the next places, and not past them', () => {
    const fork = [...links, { id: 9, from: { col: 6, row: 5 }, to: { col: 6, row: 6 } }];
    const ways = tradeWays(mapOf([...two, home(2, 6, 5)], fork));
    expect(
      [0, 1, 2].map((id) =>
        ways
          .get(id)
          ?.map(({ to }) => to.id)
          .sort(),
      ),
    ).toEqual([
      [1, 2],
      [0, 2],
      [0, 1],
    ]);
  });
});
