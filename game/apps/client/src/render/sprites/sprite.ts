import type { Pen } from './pen.ts';

export interface Sprite {
  /** Space the drawing needs around its standing point: left, top, right, bottom. */
  box: readonly [number, number, number, number];
  draw(pen: Pen): void;
}
