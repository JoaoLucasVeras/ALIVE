import { describe, expect, it } from 'vitest';
import { dateAfter } from '../session/calendar.ts';
import { THEMES } from '../theme.ts';
import { GroundPalette, shadeOf } from './ground-palette.ts';
import { CLIMATES, shadeAt, SHADES } from './season-colours.ts';
import type { SeasonNumber } from './season.ts';
import { ALWAYS_SUMMER, sameMoment, seasonAt } from './season.ts';
import { SPRITE_NAMES } from './sprites/catalogue.ts';
import { inClimate } from './sprites/seasonal.ts';

const full = (season: SeasonNumber) => ({ from: season, to: season, along: 1 });

describe('the season of a day', () => {
  it('agrees with the date in the top bar', () => {
    const names = ['Spring', 'Summer', 'Autumn', 'Winter'];
    for (let day = 0; day < 130; day++) {
      expect(names[seasonAt(day).to]).toBe(dateAfter(day).season);
    }
    expect(seasonAt(60).to).toBe(0);
  });

  it('is there at once in the first spring, and comes over five days after that', () => {
    expect(seasonAt(0)).toEqual(full(0));
    expect(seasonAt(15)).toEqual({ from: 0, to: 1, along: 0 });
    expect(seasonAt(17.5)).toEqual({ from: 0, to: 1, along: 0.5 });
    expect(seasonAt(20).along).toBe(1);
    expect(seasonAt(61).from).toBe(3);
  });

  it('changes the picture in steps, and not in every picture', () => {
    expect(sameMoment(seasonAt(16), seasonAt(16.01))).toBe(true);
    expect(sameMoment(seasonAt(16), seasonAt(16.5))).toBe(false);
    expect(sameMoment(ALWAYS_SUMMER, seasonAt(29))).toBe(true);
  });
});

describe('the colours of the ground', () => {
  it('are the approved ones in summer, on mild land', () => {
    for (const name of ['light', 'dark'] as const) {
      for (const shade of SHADES) {
        expect(shadeAt(shade, 'mild', ALWAYS_SUMMER, name)).toBe(THEMES[name][shade]);
      }
    }
  });

  it('turn white in winter, but not where it is warm', () => {
    const light = (hex: string): number => Number.parseInt(hex.slice(5), 16);
    const blue = CLIMATES.map((climate) => light(shadeAt('plains', climate, full(3), 'light')));
    expect(blue[0]).toBeGreaterThan(0xd0);
    expect(blue[1]).toBeGreaterThan(0xd0);
    expect(blue[2]).toBeLessThan(0xb0);
    expect(blue[3]).toBeLessThan(0xb0);
    expect(shadeAt('road', 'tropical', full(3), 'light')).toBe(THEMES.light.road);
  });

  it('change in the palette, while the inks stay the same', () => {
    const palette = new GroundPalette(THEMES.light);
    const ink = palette.ink('forest', 'cold');
    const source = ink.texture.source.resource as Uint8Array;
    const summer = [...source];
    palette.paint(THEMES.light, full(3));
    expect([...source]).not.toEqual(summer);
    expect(palette.ink('forest', 'cold')).toBe(ink);
    expect(new Set(SHADES.map((shade) => palette.ink(shade).texture.frame.x)).size).toBe(
      SHADES.length,
    );
  });

  it('have a second shade in every third region', () => {
    expect(shadeOf({ col: 1, row: 2 }, 'plains')).toBe('plains2');
    expect(shadeOf({ col: 1, row: 1 }, 'plains')).toBe('plains');
    expect(shadeOf({ col: 1, row: 2 }, 'forest')).toBe('forest');
  });
});

it('draws no snow on warm land, and leaves other things as they are', () => {
  expect(inClimate('hut', 'warm')).toBe('warm:hut');
  expect(inClimate('hut', 'mild')).toBe('hut');
  expect(inClimate('grass', 'tropical')).toBe('tropical:grass');
  expect(inClimate('cart', 'warm')).toBe('cart');
  for (const name of SPRITE_NAMES) {
    for (const climate of CLIMATES) expect(SPRITE_NAMES).toContain(inClimate(name, climate));
  }
});
