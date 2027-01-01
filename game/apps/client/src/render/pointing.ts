import type { GridSize } from '@alive/hex';
import { cellAt, cellToId, isInside } from '@alive/hex';
import type { Pointed } from '../session/selection.ts';
import type { Camera } from './camera.ts';
import { HEX_UNITS } from './map-units.ts';

/** Pixels that a pointer may travel during a click, as in the mockups. */
const STILL = 5;
/** Seconds that the mouse rests before the card of a region appears. */
const REST = 0.3;

export interface PointingActions {
  /** A region was clicked or tapped, or a place outside the map. */
  pick: (region: number | undefined) => void;
  /** Another region is under the mouse, or its card may be shown now. */
  point: (pointed: Pointed | undefined) => void;
}

/** The region at a point of the screen. Undefined outside the map. */
export function regionAt(camera: Camera, size: GridSize, x: number, y: number): number | undefined {
  const point = camera.toMap(x, y);
  const cell = cellAt({ x: point.x * HEX_UNITS, y: point.y * HEX_UNITS });
  return isInside(size, cell) ? cellToId(size, cell) : undefined;
}

/**
 * Tells clicks and taps from dragging and pinching, and follows the mouse. Call the result once a
 * frame, because the map also moves under a mouse that stands still. It ends with the `signal`.
 */
export function connectPointing(
  element: HTMLElement,
  camera: Camera,
  size: GridSize,
  { pick, point }: PointingActions,
  signal?: AbortSignal,
): (seconds: number) => void {
  /** Where every finger or pressed mouse button was last. */
  const down = new Map<number, { x: number; y: number }>();
  let moved = 0;
  let mouse: { x: number; y: number } | undefined;
  let rested = 0;
  /** Whether the hand moved the mouse since the last card. A map that glides by shows no cards. */
  let byHand = false;
  let pointed: Pointed | undefined;

  const local = (event: MouseEvent): { x: number; y: number } => {
    const box = element.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  const listen = <Kind extends keyof HTMLElementEventMap>(
    kind: Kind,
    hear: (event: HTMLElementEventMap[Kind]) => void,
  ): void => element.addEventListener(kind, hear, signal && { signal });
  listen('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    down.set(event.pointerId, local(event));
    // Two fingers pinch, and never click.
    moved = down.size === 1 ? 0 : Infinity;
  });
  listen('pointermove', (event) => {
    const at = local(event);
    const before = down.get(event.pointerId);
    if (before) {
      moved += Math.abs(at.x - before.x) + Math.abs(at.y - before.y);
      down.set(event.pointerId, at);
    }
    if (event.pointerType !== 'mouse') return;
    mouse = at;
    rested = 0;
    byHand = true;
  });
  listen('pointerup', (event) => {
    if (!down.delete(event.pointerId) || moved > STILL) return;
    const { x, y } = local(event);
    pick(regionAt(camera, size, x, y));
  });
  listen('pointercancel', (event) => down.delete(event.pointerId));
  listen('pointerleave', () => (mouse = undefined));

  return (seconds) => {
    const at = down.size === 0 ? mouse : undefined;
    const region = at && regionAt(camera, size, at.x, at.y);
    if (region !== pointed?.region) {
      rested = 0;
      pointed = region === undefined ? undefined : { region };
      point(pointed);
    }
    if (!at || !byHand || !pointed || pointed.card) return;
    rested += seconds;
    if (rested < REST) return;
    byHand = false;
    pointed = { ...pointed, card: at };
    point(pointed);
  };
}
