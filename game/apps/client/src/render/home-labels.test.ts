import type { Container } from 'pixi.js';
import { Texture } from 'pixi.js';
import { beforeEach, describe as group, expect, it, vi } from 'vitest';
import { THEMES } from '../theme.ts';
import { Camera } from './camera.ts';
import { describe, HomeLabels } from './home-labels.ts';
import { centre } from './map-units.ts';
import type { MapHome, SampleMap } from './sample-map.ts';
import { campMap } from './sample-map.ts';

const written: string[] = [];
const ink: unknown = new Proxy({}, { get: () => () => ink, set: () => true });
// There is no canvas outside a browser. Every line is as wide as eight pixels a letter.
vi.mock('./map-text.ts', () => ({
  TITLE: 'title',
  BODY: 'body',
  drawIn: (_canvas: unknown, _frame: unknown, _sharp: number, draw: (c: unknown) => void) => {
    draw(ink);
  },
  write: (_c: unknown, _theme: unknown, text: string) => {
    written.push(text);
    return text.length * 8;
  },
}));
vi.stubGlobal('document', { createElement: () => ({}) });
vi.stubGlobal('Path2D', Object);
vi.spyOn(Texture, 'from').mockImplementation(() => new Texture());
beforeEach(() => void (written.length = 0));

const home = (id: number, other: Partial<MapHome> = {}): MapHome => ({
  ...{
    id,
    name: `Home ${id}`,
    civ: 0,
    tier: 'camp',
    people: 10,
    regions: 1,
    first: id === 0,
    buildings: [],
  },
  cell: { col: 4 + 3 * id, row: 6 },
  ...other,
});
const mapOf = (...homes: MapHome[]): SampleMap => ({ ...campMap(), homes });
function look(zoom: number): Camera {
  const camera = new Camera({ left: -1e6, top: -1e6, right: 1e6, bottom: 1e6 });
  camera.resize(1280, 800);
  camera.zoomTo(zoom);
  const { x, y } = centre({ col: 6, row: 6 });
  camera.lookAt(x, y);
  return camera;
}
/** Which marks and which names are on the screen, in the order the homes were given. */
function shown(labels: HomeLabels, zoom: number): { marks: boolean[]; names: boolean[] } {
  labels.follow(look(zoom));
  const seen = (layer: Container | undefined): boolean[] =>
    (layer?.children ?? []).map(({ visible }) => visible);
  const [marks, names] = labels.root.children as Container[];
  return { marks: seen(marks), names: seen(names) };
}

group('the words under a name', () => {
  it('give the tier, the real number of people and the land', () => {
    expect(describe(home(0))).toBe('Camp · 10 people');
    expect(describe(home(0, { people: 1 }))).toBe('Camp · 1 person');
    const village = home(1, { tier: 'village', people: 128, regions: 2 });
    expect(describe(village)).toBe('Village · 128 people · 2 regions');
  });
});

group('the names and marks of homes', () => {
  it('are names from near, and marks from far away', () => {
    const labels = new HomeLabels(mapOf(home(0), home(1)), THEMES.light, 1);
    expect(shown(labels, 0.9)).toEqual({ marks: [false, false], names: [true, true] });
    expect(shown(labels, 0.45)).toEqual({ marks: [true, true], names: [false, false] });
  });

  it('leave out camps and villages from farthest away, but never the first home', () => {
    const homes = [
      home(0),
      home(1),
      home(2, { tier: 'village' }),
      home(3, { tier: 'town' }),
      home(4, { tier: 'city' }),
    ];
    const { marks, names } = shown(new HomeLabels(mapOf(...homes), THEMES.light, 1), 0.31);
    expect(marks).toEqual([true, false, false, true, true]);
    expect(names).toEqual([false, false, false, false, true]);
  });

  it('give way to a more important place', () => {
    const beside = { cell: { col: 7, row: 6 } };
    const homes = [
      home(0, { cell: { col: 2, row: 2 } }),
      home(1, beside),
      home(2, { ...beside, tier: 'town' }),
    ];
    expect(shown(new HomeLabels(mapOf(...homes), THEMES.light, 1), 0.7).names).toEqual([
      true,
      false,
      true,
    ]);
  });

  it('are drawn again only when they say something else', () => {
    const labels = new HomeLabels(mapOf(home(0), home(1)), THEMES.light, 1);
    shown(labels, 0.9);
    written.length = 0;
    shown(labels, 1);
    expect(written).toEqual([]);
    labels.update(mapOf(home(0), home(1, { people: 11 })));
    shown(labels, 1);
    expect(written).toEqual(['Home 1', 'Camp · 11 people']);
    written.length = 0;
    labels.paint(THEMES.dark, 1);
    shown(labels, 1);
    expect(written).toHaveLength(4);
  });

  it('stand below the lowest building of a place that grew', () => {
    const lineOf = (buildings: string[]): number => {
      const labels = new HomeLabels(mapOf(home(1, { buildings })), THEMES.light, 1);
      shown(labels, 1.45);
      const [, names] = labels.root.children as Container[];
      return names?.children[0]?.y ?? 0;
    };
    const camp = lineOf([]);
    expect(lineOf(['house'])).toBeGreaterThanOrEqual(camp);
    expect(lineOf(new Array<string>(20).fill('house'))).toBeGreaterThan(camp + 20);
  });

  it('go with their home', () => {
    const labels = new HomeLabels(mapOf(home(0), home(1)), THEMES.light, 1);
    labels.update(mapOf(home(0)));
    expect(shown(labels, 0.9).names).toEqual([true]);
  });
});
