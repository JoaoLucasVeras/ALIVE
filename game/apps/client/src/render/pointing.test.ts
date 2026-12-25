import { cellToId, idToCell } from '@alive/hex';
import { describe, expect, it } from 'vitest';
import type { Pointed } from '../session/selection.ts';
import { Camera } from './camera.ts';
import { centre } from './map-units.ts';
import { connectPointing, regionAt } from './pointing.ts';

const size = { cols: 12, rows: 10 };

function setUp() {
  const camera = new Camera({ left: 0, top: 0, right: 2000, bottom: 2000 });
  camera.resize(1000, 800);
  camera.zoomTo(1);
  camera.lookAt(500, 400);
  const heard = new Map<string, (event: unknown) => void>();
  const element = {
    addEventListener: (name: string, listener: (event: unknown) => void) =>
      heard.set(name, listener),
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
  } as unknown as HTMLElement;
  const picks: (number | undefined)[] = [];
  let pointed: Pointed | undefined;
  const frame = connectPointing(element, camera, size, {
    pick: (region) => picks.push(region),
    point: (now) => (pointed = now),
  });
  const send = (name: string, x = 0, y = 0, more = {}): void =>
    heard.get(name)?.({
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
      clientX: x,
      clientY: y,
      ...more,
    });
  return { camera, frame, picks, send, pointed: () => pointed };
}

describe('the region at a point of the screen', () => {
  it('is right for the middle of every region, at every zoom', () => {
    const { camera } = setUp();
    for (const zoom of [0.3, 0.9, 2.6]) {
      camera.zoomTo(zoom);
      for (let id = 0; id < size.cols * size.rows; id++) {
        const { x, y } = centre(idToCell(size, id));
        const at = camera.toScreen(x, y);
        expect(regionAt(camera, size, at.x, at.y)).toBe(id);
      }
    }
  });

  it('is nothing outside the map', () => {
    const { camera } = setUp();
    const at = camera.toScreen(-200, 0);
    expect(regionAt(camera, size, at.x, at.y)).toBeUndefined();
  });
});

describe('clicking', () => {
  const { x, y } = centre({ col: 5, row: 4 });
  const id = cellToId(size, { col: 5, row: 4 });

  it('picks a region, also when the hand is not quite still', () => {
    const { send, picks } = setUp();
    send('pointerdown', x, y);
    send('pointermove', x + 2, y + 1);
    send('pointerup', x + 2, y + 1);
    expect(picks).toEqual([id]);
  });

  it('does not pick after a drag, even one that comes back', () => {
    const { send, picks } = setUp();
    send('pointerdown', x, y);
    send('pointermove', x + 40, y);
    send('pointermove', x, y);
    send('pointerup', x, y);
    expect(picks).toEqual([]);
  });

  it('does not pick after a pinch, nor with another mouse button, nor when it is broken off', () => {
    const { send, picks } = setUp();
    const finger = (pointerId: number) => ({ pointerId, pointerType: 'touch' });
    send('pointerdown', x, y, finger(1));
    send('pointerdown', x + 90, y, finger(2));
    send('pointerup', x + 90, y, finger(2));
    send('pointerup', x, y, finger(1));
    send('pointerdown', x, y, { button: 2 });
    send('pointerup', x, y, { button: 2 });
    send('pointerdown', x, y);
    send('pointercancel', x, y);
    expect(picks).toEqual([]);
    send('pointerdown', x, y, finger(3));
    send('pointerup', x, y, finger(3));
    expect(picks).toEqual([id]);
  });
});

describe('pointing', () => {
  const { x, y } = centre({ col: 5, row: 4 });
  const id = cellToId(size, { col: 5, row: 4 });

  it('knows the region at once, and shows its card after a rest', () => {
    const { send, frame, pointed } = setUp();
    send('pointermove', x, y);
    frame(0.016);
    expect(pointed()).toEqual({ region: id });
    frame(0.2);
    send('pointermove', x + 3, y);
    frame(0.2);
    expect(pointed()).not.toHaveProperty('card');
    frame(0.2);
    expect(pointed()).toEqual({ region: id, card: { x: x + 3, y } });
    send('pointermove', x + 8, y);
    frame(0.1);
    expect(pointed()).toEqual({ region: id, card: { x: x + 3, y } });
    send('pointermove', x + 100, y);
    frame(0.1);
    expect(pointed()).toEqual({ region: id + 1 });
  });

  it('follows a map that moves under a still mouse', () => {
    const { camera, send, frame, pointed } = setUp();
    send('pointermove', x, y);
    frame(0.4);
    camera.dragBy(-97, 0);
    frame(0.016);
    expect(pointed()).toEqual({ region: id + 1 });
    // No card, because the hand did not move the mouse there.
    frame(1);
    expect(pointed()).toEqual({ region: id + 1 });
    send('pointermove', x + 1, y);
    frame(0.4);
    expect(pointed()).toHaveProperty('card');
  });

  it('stops while the map is dragged and when the mouse leaves, and ignores fingers', () => {
    const { send, frame, pointed } = setUp();
    send('pointermove', x, y, { pointerType: 'touch' });
    frame(1);
    expect(pointed()).toBeUndefined();
    send('pointermove', x, y);
    frame(1);
    expect(pointed()).toBeDefined();
    send('pointerdown', x, y);
    frame(0.016);
    expect(pointed()).toBeUndefined();
    send('pointerup', x, y);
    frame(0.016);
    expect(pointed()).toEqual({ region: id });
    send('pointerleave');
    frame(0.016);
    expect(pointed()).toBeUndefined();
  });
});
