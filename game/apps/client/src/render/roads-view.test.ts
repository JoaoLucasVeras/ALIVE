import { cellToId } from '@alive/hex';
import type { Graphics } from 'pixi.js';
import { beforeEach, describe, expect, it } from 'vitest';
import { THEMES } from '../theme.ts';
import { GroundPalette } from './ground-palette.ts';
import { Camera } from './camera.ts';
import { decorate } from './decoration.ts';
import { centre } from './map-units.ts';
import { coursesOf } from './road-course.ts';
import { PER_REGION, RoadWork } from './road-work.ts';
import { RoadsView } from './roads-view.ts';
import type { RoadLink, SampleMap } from './sample-map.ts';
import { campMap } from './sample-map.ts';
import { BLANK_ATLAS } from './sprites/blank-atlas.ts';

const atlas = BLANK_ATLAS;
const valley = campMap();
/** From the camp in the valley over the river, to a place three regions east. */
const CELLS = [5, 6, 7, 8].map((col) => ({ col, row: 6 }));
const [home] = valley.homes;
if (!home) throw new Error('No camp');
const east = { ...home, id: 1, first: false, cell: { col: 8, row: 6 } };
const links = (more: Partial<RoadLink> = {}): RoadLink[] =>
  CELLS.slice(1).map((to, i) => ({ id: i, from: CELLS[i] ?? to, to, ...more }));
const withRoads = (...roadLinks: RoadLink[]): SampleMap => ({
  ...valley,
  homes: [home, east],
  roadLinks,
});
function camera(zoom: number, col = 6): Camera {
  const all = new Camera({ left: -1e6, top: -1e6, right: 1e6, bottom: 1e6 });
  all.resize(800, 600);
  all.zoomTo(zoom);
  const { x, y } = centre({ col, row: 6 });
  all.lookAt(x, y);
  return all;
}

describe('the work on a road', () => {
  const map = withRoads(...links());
  const [course] = coursesOf(map);
  if (!course) throw new Error('No road');
  const each = course.length / 3;
  let work: RoadWork;
  beforeEach(() => {
    work = new RoadWork(map);
    work.update(map);
  });

  it('goes from region to region, with dashes where the road will go', () => {
    expect(work.stateOf(course)).toMatchObject({ laid: [], planned: [[0, course.length]] });
    const front = work.advance(course, PER_REGION / 2);
    expect(front).toMatchObject({ from: 0, cut: false });
    expect(front?.at).toBeCloseTo(each / 2);
    work.advance(course, PER_REGION);
    work.advance(course, PER_REGION / 2);
    const { laid, planned } = work.stateOf(course);
    expect(laid).toHaveLength(1);
    expect(laid[0]?.[1]).toBeCloseTo(each * 1.5);
    expect(planned[0]?.[0]).toBeCloseTo(each * 1.5);
    for (let i = 0; i < 3; i++) work.advance(course, PER_REGION);
    expect(work.advance(course, 1)).toBeUndefined();
    expect(work.stateOf(course)).toMatchObject({ planned: [], paved: [], paving: [] });
  });

  it('waits for the real work, and people go home when it stands still', () => {
    const half = withRoads(...links({ done: 0.5 }));
    const [open] = coursesOf(half);
    if (!open) throw new Error('No road');
    work.update(half);
    for (let i = 0; i < 10; i++) work.advance(open, 1);
    expect(work.stateOf(open).laid[0]?.[1]).toBeCloseTo(each / 2);
    expect(work.advance(open, 10)).toBeUndefined();
    work.update(map);
    expect(work.advance(course, 1)).toBeDefined();
  });

  it('paves a finished road from one end to the other', () => {
    const paved = withRoads(...links({ paved: 1 }));
    work.keepUp(course);
    work.update(paved);
    const [stone] = coursesOf(paved);
    if (!stone) throw new Error('No road');
    expect(work.advance(stone, PER_REGION / 2)?.cut).toBe(true);
    const state = work.stateOf(stone);
    expect(state.paved[0]?.[1]).toBeCloseTo(each / 2);
    expect(state.paving[0]?.[0]).toBeCloseTo(each / 2);
    expect(state.laid).toEqual([[0, course.length]]);
  });

  it('goes on from the end that is finished', () => {
    const [first, second, third] = links() as [RoadLink, RoadLink, RoadLink];
    work.update(withRoads(third));
    work.keepUp(coursesOf(withRoads(third))[0] ?? course);
    work.update(withRoads(first, second, third));
    const front = work.advance(course, PER_REGION / 2);
    expect(front?.at).toBeCloseTo(each * 1.5);
    expect(front?.from).toBeCloseTo(course.length);
  });
});

describe('roads on the map', () => {
  const draws = (view: RoadsView): Graphics[] => view.ground.children as Graphics[];

  it('shows those that are there at once, and lays new ones bit by bit', () => {
    const there = new RoadsView(
      withRoads(...links()),
      atlas,
      THEMES.light,
      new GroundPalette(THEMES.light),
    );
    there.follow(camera(1.5));
    there.animate(0, 1);
    expect(draws(there)).toHaveLength(1);
    expect(there.people.children).toHaveLength(0);

    const view = new RoadsView(withRoads(), atlas, THEMES.light, new GroundPalette(THEMES.light));
    view.follow(camera(1.5));
    view.update(withRoads(...links()));
    view.animate(1, 1);
    // Three people and the stone that one of them carries.
    expect(view.people.children).toHaveLength(4);
    for (let i = 0; i < 4; i++) view.animate(i, PER_REGION);
    expect(view.people.children).toHaveLength(0);
  });

  it('does not make anybody wait for a road that is not on the screen', () => {
    const view = new RoadsView(withRoads(), atlas, THEMES.light, new GroundPalette(THEMES.light));
    view.follow(camera(1.5, 60));
    view.update(withRoads(...links()));
    view.animate(1, 0.01);
    view.follow(camera(1.5));
    view.animate(2, 0.01);
    expect(view.people.children).toHaveLength(0);
  });

  it('lets a road that was cut fade from the map', () => {
    const view = new RoadsView(
      withRoads(...links()),
      atlas,
      THEMES.light,
      new GroundPalette(THEMES.light),
    );
    view.follow(camera(0.9));
    view.update(withRoads());
    view.animate(0, 0.6);
    expect(draws(view)[0]?.alpha).toBeCloseTo(0.5);
    view.animate(0, 0.7);
    expect(draws(view)).toHaveLength(0);
  });

  it('keeps what is left when one part of a road is cut', () => {
    const view = new RoadsView(
      withRoads(...links()),
      atlas,
      THEMES.light,
      new GroundPalette(THEMES.light),
    );
    view.follow(camera(0.9));
    view.update(withRoads(...links().slice(0, 1)));
    view.animate(0, 2);
    expect(draws(view)).toHaveLength(1);
    expect(draws(view)[0]?.alpha).toBe(1);
    expect(view.people.children).toHaveLength(0);
  });

  it('draws roads at every zoom, and people only from near', () => {
    const view = new RoadsView(withRoads(), atlas, THEMES.dark, new GroundPalette(THEMES.dark));
    view.follow(camera(1.5));
    view.update(withRoads(...links()));
    view.animate(1, 1);
    for (const zoom of [0.3, 0.42, 0.9, 2.6]) {
      view.follow(camera(zoom));
      expect(draws(view)[0]?.visible).toBe(true);
      expect(draws(view)[0]?.bounds.width).toBeGreaterThan(100);
      expect(view.people.visible).toBe(zoom > 0.6);
    }
    view.follow(camera(1.5, 60));
    expect(draws(view)[0]?.visible).toBe(false);
  });
});

it('trees make room for a road', () => {
  const cells = [
    { col: 4, row: 4 },
    { col: 5, row: 3 },
    { col: 6, row: 3 },
  ];
  const way = cells.slice(1).map((to, i) => ({ id: i, from: cells[i] ?? to, to }));
  const forest = valley.regions[cellToId(valley.size, { col: 5, row: 3 })];
  if (forest?.terrain !== 'forest') throw new Error('No forest there');
  const before = decorate(valley).near(forest);
  const map = { ...valley, roadLinks: way };
  const after = decorate(map).near(forest);
  expect(after.length).toBeLessThan(before.length);
  const points = coursesOf(map).flatMap(({ points }) => points);
  for (const { x, y } of after) {
    // A tree is drawn from its foot, six units below the middle of its crown.
    expect(Math.min(...points.map((at) => Math.hypot(at.x - x, at.y - y)))).toBeGreaterThan(5);
  }
});
