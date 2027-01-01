import { expect, it } from 'vitest';
import { MapNews } from './map-news.ts';
import { prepareCourses } from './road-course.ts';
import type { RoadLink, SampleMap } from './sample-map.ts';
import { campMap } from './sample-map.ts';

const link = (id: number, col: number, row: number): RoadLink => ({
  ...{ id, from: { col, row }, to: { col: col + 1, row } },
});
const withRoads = (): SampleMap => ({
  ...campMap(),
  // Three roads that do not touch.
  roadLinks: [link(1, 5, 2), link(2, 8, 5), link(3, 6, 8)],
});

it('finds the way of one road after another, and remembers those it has', () => {
  const map = withRoads();
  const steps = [1, 2, 3].map(() => prepareCourses(map, () => false));
  expect(steps).toEqual([false, false, true]);
  expect(prepareCourses({ ...map }, () => false)).toBe(true);
});

it('shows the newest map, once', () => {
  const shown: SampleMap[] = [];
  const news = new MapNews((map) => shown.push(map));
  const [old, next] = [campMap(), campMap()];
  news.take(old);
  news.take(next);
  news.catchUp();
  news.catchUp();
  expect(shown).toHaveLength(1);
  expect(shown[0]).toBe(next);
});
