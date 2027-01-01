import { describe, expect, it } from 'vitest';
import type { Cell } from '@alive/hex';
import { cellAt, cellToId, distance, idToCell, isInside, neighbours } from '@alive/hex';
import { centre, HEX_UNITS } from './map-units.ts';
import { measureRivers } from './near-rivers.ts';
import { coursesOf } from './road-course.ts';
import { riverLines } from './rivers.ts';
import type { MapHome, RoadLink, SampleMap } from './sample-map.ts';
import { layoutOf } from './settlement-layout.ts';
import { wholeLand } from './whole-land.ts';

/** Six places on real land, each joined to the nearest older one. */
function peopled(seed: number): SampleMap {
  const map = wholeLand(seed, { size: 'small' });
  const { size, regions } = map;
  const land = regions.filter(({ terrain }) => terrain !== 'water' && terrain !== 'mountain');
  const homes: MapHome[] = [];
  for (const { cell } of land.slice(Math.floor(land.length / 3))) {
    const away = homes.map((home) => distance(home.cell, cell));
    if (away.some((steps) => steps < 4) || (away.length > 0 && Math.min(...away) > 5)) continue;
    homes.push({
      ...{ id: homes.length, name: '', civ: 0, tier: 'camp', people: 20, regions: 1, cell },
      first: homes.length === 0,
      buildings: ['house', 'house', 'storehouse', 'tannery', 'farm', 'house'],
    });
    if (homes.length === 6) break;
  }
  const links = new Map<number, RoadLink>();
  homes.forEach(({ cell }, i) => {
    const older = new Set(homes.slice(0, i).map((home) => cellToId(size, home.cell)));
    for (const [a, b] of way(map, cell, older)) {
      const [from, to] = a < b ? [a, b] : [b, a];
      const id = from * 10_000 + to;
      links.set(id, { id, from: idToCell(size, from), to: idToCell(size, to) });
    }
  });
  return { ...map, homes, roadLinks: [...links.values()].sort((a, b) => a.id - b.id) };
}
function way({ size, regions }: SampleMap, from: Cell, to: ReadonlySet<number>) {
  const before = new Map<number, number>();
  const open = [cellToId(size, from)];
  const seen = new Set(open);
  for (const id of open) {
    if (to.has(id)) {
      const steps: [number, number][] = [];
      for (let at = id; before.has(at); at = before.get(at) as number)
        steps.push([before.get(at) as number, at]);
      return steps;
    }
    for (const cell of neighbours(idToCell(size, id))) {
      if (!isInside(size, cell)) continue;
      const next = cellToId(size, cell);
      if (seen.has(next) || regions[next]?.terrain === 'water') continue;
      seen.add(next);
      before.set(next, id);
      open.push(next);
    }
  }
  return [];
}
const worlds = [1, 3, 5, 7, 9].map(peopled);

describe('the course of a road', () => {
  it('runs on dry land, and through no building or field', () => {
    for (const map of worlds) {
      const parts = map.homes.flatMap((home) => {
        const { x, y } = centre(home.cell);
        const { buildings, fields } = layoutOf(home, map);
        return [...buildings, ...fields].map((part) => ({ x: x + part.x, y: y + part.y }));
      });
      const courses = coursesOf(map);
      expect(courses.length).toBeGreaterThan(3);
      for (const { x, y } of courses.flatMap(({ points }) => points)) {
        const cell = cellAt({ x: x * HEX_UNITS, y: y * HEX_UNITS });
        expect(map.regions[cellToId(map.size, cell)]?.terrain).not.toBe('water');
        for (const part of parts) expect(Math.hypot(part.x - x, part.y - y)).toBeGreaterThan(8);
      }
    }
  });

  it('crosses every river on a bridge, and runs along none', () => {
    let bridges = 0;
    for (const map of worlds) {
      const toRiver = measureRivers(riverLines(map));
      for (const course of coursesOf(map)) {
        course.points.forEach((point, i) => {
          if (toRiver(point) >= 7) return;
          const along = course.at[i] ?? 0;
          expect(course.bridges.some(({ from, to }) => along >= from && along <= to)).toBe(true);
        });
        for (const { from, to } of course.bridges) expect(to - from).toBeLessThan(60);
        bridges += course.bridges.length;
      }
    }
    expect(bridges).toBeGreaterThan(5);
  });

  it('reaches from one place to the other, and ends before its tents', () => {
    for (const map of worlds) {
      for (const { cells, points } of coursesOf(map)) {
        for (const [cell, end] of [
          [cells[0], points[0]],
          [cells.at(-1), points.at(-1)],
        ] as const) {
          const home = map.homes.find(
            (each) => each.cell.col === cell?.col && each.cell.row === cell.row,
          );
          if (!home) continue;
          const middle = centre(home.cell);
          const away = Math.hypot((end?.x ?? 0) - middle.x, (end?.y ?? 0) - middle.y);
          expect(away).toBeGreaterThan(40);
          expect(away).toBeLessThan(135);
        }
      }
    }
  });

  it('stays the same object until something beside it changes', () => {
    const [map] = worlds as [SampleMap];
    const before = coursesOf(map);
    const people = { ...map, homes: map.homes.map((home) => ({ ...home, people: 99 })) };
    coursesOf(people).forEach((course, i) => expect(course.points).toBe(before[i]?.points));
    const [home, ...others] = map.homes as [MapHome];
    const grown = { ...home, buildings: [...home.buildings, 'house'] };
    const after = coursesOf({ ...map, homes: [grown, ...others] });
    expect(after.some((course, i) => course.points === before[i]?.points)).toBe(true);
  });

  it('comes from the map alone', () => {
    const again = coursesOf(peopled(1)).map(({ points, bridges }) => ({ points, bridges }));
    const first = coursesOf(worlds[0] as SampleMap);
    expect(again).toEqual(first.map(({ points, bridges }) => ({ points, bridges })));
  });
});
