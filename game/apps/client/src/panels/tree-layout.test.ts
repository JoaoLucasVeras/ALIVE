import { describe, expect, it } from 'vitest';
import { DESIGN } from '../session/design-data.ts';
import {
  BANDS,
  BOX,
  chainFrom,
  HEIGHT,
  leadsTo,
  LINES,
  PLACES,
  requiredBy,
  WAYS,
  WIDTH,
} from './tree-layout.ts';

const placeOf = (id: string) => {
  const place = PLACES.get(id);
  if (!place) throw new Error(`no place for ${id}`);
  return place;
};

describe('the places of the technology tree', () => {
  it('has one for every technology and every way, inside its own era', () => {
    expect(PLACES.size).toBe(DESIGN.technologies.length + WAYS.size);
    for (const { x, width, technologies, ways } of BANDS) {
      for (const { id } of [...technologies, ...ways]) {
        const place = placeOf(id);
        expect(place.x).toBeGreaterThanOrEqual(x);
        expect(place.x + BOX.width).toBeLessThanOrEqual(x + width);
        expect(place.y + BOX.height).toBeLessThanOrEqual(HEIGHT);
      }
    }
    expect(BANDS.map(({ id }) => id)).toEqual(DESIGN.eras.map(({ id }) => id));
    expect(WIDTH).toBeGreaterThan(0);
  });

  it('never lays two boxes over each other', () => {
    const all = [...PLACES.values()];
    const over = all.filter((a, i) =>
      all
        .slice(i + 1)
        .some((b) => Math.abs(a.x - b.x) < BOX.width && Math.abs(a.y - b.y) < BOX.height),
    );
    expect(over).toEqual([]);
  });

  it('draws every line from left to right', () => {
    expect(LINES).toHaveLength(
      DESIGN.technologies.reduce((sum, { requires }) => sum + requires.length, 0),
    );
    for (const { from, to, path } of LINES) {
      expect(placeOf(from).x + BOX.width).toBeLessThan(placeOf(to).x);
      expect(path).toMatch(/^M[\d.]+ /);
    }
  });

  it('knows only technologies that exist, also at the crossroads', () => {
    for (const { requires } of WAYS.values()) expect(PLACES.has(requires)).toBe(true);
  });

  it('follows the lines both ways', () => {
    const [line] = LINES;
    if (!line) throw new Error('no lines');
    expect(chainFrom(line.to, requiredBy).has(line.from)).toBe(true);
    expect(chainFrom(line.from, leadsTo).has(line.to)).toBe(true);
  });
});
