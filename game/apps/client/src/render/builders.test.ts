import { Container, Texture } from 'pixi.js';
import { beforeEach, expect, it } from 'vitest';
import { Builders } from './builders.ts';
import { Built } from './built.ts';
import type { Layout, Part } from './settlement-layout.ts';
import type { Atlas } from './sprites/atlas.ts';
import { SPRITE_NAMES } from './sprites/catalogue.ts';

const textures = Object.fromEntries(
  SPRITE_NAMES.map((name) => [name, new Texture({ source: Texture.WHITE.source, label: name })]),
);
const atlas = { textures, whole: Texture.WHITE, paint: () => undefined } as unknown as Atlas;
const layout = (...buildings: Part[]): Layout => ({
  ...{ buildings, fields: [], kept: [], bottom: 0 },
  middles: [{ x: 0, y: 0 }],
});
const hut = (of: number): Part => ({ of, on: 0, name: 'hut', x: of * 30 - 60, y: 50, size: 0.6 });

let place: Container;
let built: Built;
let builders: Builders;
beforeEach(() => {
  place = new Container();
  built = new Built(() => place, atlas);
  builders = new Builders(place, atlas, { size: 0.7, first: 0 });
});
/** What is drawn of buildings, or of people. */
const drawn = (what: string): string[] =>
  place.children.flatMap((sprite) => {
    const label = (sprite as unknown as { texture: Texture }).texture.label ?? '';
    return label.startsWith(what) ? [label] : [];
  });
let time = 0;
/** Lets time pass, and tells every drawing of the hut that was seen. */
function pass(seconds: number): string[] {
  const seen: string[] = [];
  for (let i = 0; i < seconds * 20; i++) {
    time += 0.05;
    builders.animate(built.open, time, 0.05);
    built.animate(0.05);
    const last = drawn('hut').at(-1);
    if (last && last !== seen.at(-1)) seen.push(last);
  }
  return seen;
}

it('lets a house rise step by step, also when it was finished within a day', () => {
  built.show(layout(hut(1)), []);
  pass(0.5);
  expect(drawn('hut')).toEqual([]);
  expect(drawn('person')).toHaveLength(2);
  expect(pass(15)).toEqual(['hut:1', 'hut:2', 'hut:3', 'hut:4', 'hut:5', 'hut']);
  expect(drawn('hut')).toEqual(['hut']);
  // Then the builders go home.
  expect(drawn('person')).toEqual([]);
  expect(drawn('log')).toEqual([]);
});

it('waits for the real work, and its builders leave when nobody works', () => {
  built.show(layout(hut(1)), [{ at: 1, done: 0.5 }]);
  expect(pass(8).at(-1)).toBe('hut:3');
  expect(drawn('person')).toHaveLength(2);
  pass(15);
  expect(drawn('hut')).toEqual(['hut:3']);
  expect(drawn('person')).toEqual([]);
  built.show(layout(hut(1)), []);
  pass(1);
  expect(drawn('person')).toHaveLength(2);
  expect(pass(15).at(-1)).toBe('hut');
});

it('has builders at four buildings at most, and the others do not wait for them', () => {
  built.show(layout(...[1, 2, 3, 4, 5, 6].map(hut)), []);
  pass(0.1);
  expect(drawn('person')).toHaveLength(8);
  expect(drawn('hut')).toHaveLength(2);
  pass(30);
  expect(drawn('hut')).toEqual(new Array(6).fill('hut'));
});

it('shows everything as it really is when nothing should move', () => {
  built.show(layout(hut(1), hut(2)), [{ at: 2, done: 0.5 }]);
  pass(3);
  built.keepUp();
  builders.leave();
  expect(drawn('hut').sort()).toEqual(['hut', 'hut:3']);
  expect(drawn('person')).toEqual([]);
});
