import type { Point } from '@alive/hex';
import type { Wild } from './nature.ts';
import type { Climate } from './season-colours.ts';
import type { SpriteName } from './sprites/catalogue.ts';
import { inClimate } from './sprites/seasonal.ts';

/** A drawing on the map. */
export interface Placed extends Point {
  name: SpriteName;
  size: number;
  turn?: number;
  /** Seen only from close by. */
  close?: boolean;
  /** Lies on the ground, under everything that stands. */
  flat?: boolean;
}

const LEAFY = ['leafyA', 'leafyB', 'leafyC'] as const;
const FIRS = ['firA', 'firB'] as const;
const PEAKS = ['peakA', 'peakB', 'peakC'] as const;
const HILLS = ['hillA', 'hillB', 'hillC'] as const;
/** How many trees are firs. */
const FIR_SHARE = 0.2;
/** Trees are placed by the middle of their crown, and drawn from the foot of their trunk. */
const FOOT = 6;

/** Gives something wild its drawing. The same place always gets the same one. */
export function dress(wild: Wild, climate?: Climate): Placed {
  const placed = drawingOf(wild);
  return { ...placed, name: inClimate(placed.name, climate) };
}

function drawingOf({ kind, x, y, size }: Wild): Placed {
  const luck = luckAt(x, y);
  const pick = <T>(list: readonly [T, ...T[]]): T =>
    list[Math.floor(luck * 997) % list.length] ?? list[0];
  switch (kind) {
    case 'tree':
      return { name: pick(luck < FIR_SHARE ? FIRS : LEAFY), x, y: y + FOOT, size: size * 0.95 };
    case 'snowTree':
      return { name: 'snowFir', x, y: y + FOOT, size };
    case 'mountain':
      return { name: pick(PEAKS), x, y, size: size * 0.92 };
    case 'hill':
      return { name: pick(HILLS), x, y, size: size * 1.05 };
    case 'grass':
      return { name: 'grass', x, y, size, close: true, flat: true };
    case 'dune':
      return { name: 'dune', x, y, size, flat: true };
    case 'palm':
    case 'reeds':
      return { name: kind, x, y, size };
  }
}

/** Luck from 0 to 1 that says nothing about the luck next to it, so that no rows appear. */
export function luckOf(a: number, b: number, c: number): number {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 1597334677);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
const luckAt = (x: number, y: number): number => luckOf(Math.round(x * 8), Math.round(y * 8), 1);
