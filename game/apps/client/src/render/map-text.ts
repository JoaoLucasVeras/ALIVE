import { Texture } from 'pixi.js';
import type { Theme } from '../theme.ts';

export const TITLE = '"Space Grotesk", "Segoe UI", sans-serif';
export const BODY = 'Inter, "Segoe UI", sans-serif';

/** Writes one centred line in the colour of names, with a halo around the letters. Gives its width. */
export function write(
  c: CanvasRenderingContext2D,
  theme: Theme,
  text: string,
  y: number,
  font: string,
  halo: number,
  strength = 1,
): number {
  c.font = font;
  c.lineWidth = halo;
  c.strokeStyle = theme.labelHalo;
  c.strokeText(text, 0, y);
  c.globalAlpha = strength;
  c.fillStyle = theme.label;
  c.fillText(text, 0, y);
  c.globalAlpha = 1;
  return c.measureText(text).width;
}

/** The size of a small picture, and where its own zero point is. */
export interface Frame {
  width: number;
  height: number;
  origin: { x: number; y: number };
}

/** Draws on a canvas that is this much sharper than its size, wiping what was there. */
export function drawIn(
  canvas: HTMLCanvasElement,
  { width, height, origin }: Frame,
  sharpness: number,
  draw: (c: CanvasRenderingContext2D) => void,
): void {
  canvas.width = Math.ceil(width * sharpness);
  canvas.height = Math.ceil(height * sharpness);
  const c = canvas.getContext('2d');
  if (!c) throw new Error('This browser cannot draw the labels');
  c.setTransform(sharpness, 0, 0, sharpness, origin.x * sharpness, origin.y * sharpness);
  c.textAlign = 'center';
  c.lineJoin = 'round';
  draw(c);
}

/** A new picture with something drawn on it. */
export function picture(
  frame: Frame,
  sharpness: number,
  draw: (c: CanvasRenderingContext2D) => void,
): Texture {
  const canvas = document.createElement('canvas');
  drawIn(canvas, frame, sharpness, draw);
  return Texture.from({ resource: canvas, resolution: sharpness }, true);
}
