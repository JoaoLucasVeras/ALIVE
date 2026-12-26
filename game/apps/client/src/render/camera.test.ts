import { describe, expect, it } from 'vitest';
import { Camera, MAX_ZOOM, MIN_ZOOM, zoomLevel } from './camera.ts';

function camera(): Camera {
  const made = new Camera({ left: 0, top: 0, right: 1000, bottom: 800 });
  made.resize(1200, 700);
  made.lookAt(500, 400);
  return made;
}

describe('moving land out from behind a panel', () => {
  const setUp = (width: number, height: number): Camera => {
    const camera = new Camera({ left: 0, top: 0, right: 5000, bottom: 5000 });
    camera.resize(width, height);
    camera.zoomTo(1);
    camera.lookAt(2000, 2000);
    camera.smooth = false;
    return camera;
  };

  it('puts it beside the panel, or below it on a phone', () => {
    const wide = setUp(1200, 800);
    wide.uncover(2400, 1800, 56, { left: 880, right: 1190, top: 74, bottom: 500 });
    expect(wide.toScreen(2400, 1800)).toEqual({ x: 816, y: 200 });
    const phone = setUp(390, 844);
    phone.uncover(2100, 1900, 56, { left: 90, right: 380, top: 118, bottom: 420 });
    expect(phone.toScreen(2100, 1900)).toEqual({ x: 295, y: 484 });
  });

  it('leaves land alone that can be seen, and a glide that is on its way', () => {
    const camera = setUp(1200, 800);
    const panel = { left: 880, right: 1190, top: 74, bottom: 500 };
    camera.uncover(2000, 2000, 56, panel);
    camera.uncover(2400, 2300, 56, panel);
    expect([camera.x, camera.y]).toEqual([2000, 2000]);
    camera.smooth = true;
    camera.glideTo(2300, 1800);
    camera.uncover(2400, 1800, 56, panel);
    camera.update(5);
    expect([camera.x, camera.y]).toEqual([2300, 1800]);
  });
});

describe('camera', () => {
  it('drags the map with the finger, at any zoom', () => {
    const cam = camera();
    cam.zoomTo(2);
    const grabbed = cam.toMap(300, 200);
    cam.dragBy(50, -20);
    const now = cam.toScreen(grabbed.x, grabbed.y);
    expect(now.x).toBeCloseTo(350);
    expect(now.y).toBeCloseTo(180);
  });

  it('keeps the point under the cursor still through a smooth zoom', () => {
    const cam = camera();
    const point = cam.toMap(500, 300);
    cam.zoomBy(1.5, 500, 300);
    for (let i = 0; i < 12; i++) {
      cam.update(1 / 60);
      const now = cam.toScreen(point.x, point.y);
      expect(now.x).toBeCloseTo(500);
      expect(now.y).toBeCloseTo(300);
    }
    expect(cam.zoom).toBeCloseTo(0.9 * 1.5);
  });

  it('takes 150 milliseconds to zoom, or none with reduced motion', () => {
    const cam = camera();
    cam.zoomBy(2);
    cam.update(0.1);
    expect(cam.zoom).toBeGreaterThan(0.9);
    expect(cam.zoom).toBeLessThan(1.8);
    cam.update(0.051);
    expect(cam.zoom).toBeCloseTo(1.8);
    cam.smooth = false;
    cam.zoomBy(0.5);
    expect(cam.zoom).toBeCloseTo(0.9);
  });

  it('adds up quick steps', () => {
    const cam = camera();
    cam.zoomBy(1.2);
    cam.update(0.01);
    cam.zoomBy(1.2);
    cam.update(1);
    expect(cam.zoom).toBeCloseTo(0.9 * 1.44);
  });

  it('stays within its limits', () => {
    const cam = camera();
    cam.zoomTo(99);
    expect(cam.zoom).toBe(MAX_ZOOM);
    cam.zoomTo(0);
    expect(cam.zoom).toBe(MIN_ZOOM);
    cam.dragBy(1e6, 1e6);
    expect([cam.x, cam.y]).toEqual([0, 0]);
    cam.dragBy(-1e6, -1e6);
    expect([cam.x, cam.y]).toEqual([1000, 800]);
  });

  it('glides to a point, slowly at both ends, and any other move ends it', () => {
    const cam = camera();
    cam.lookAt(100, 100);
    cam.glideTo(500, 300);
    cam.update(0.07);
    expect(cam.x).toBeLessThan(110);
    cam.update(0.28);
    expect([cam.x, cam.y]).toEqual([expect.closeTo(300), expect.closeTo(200)]);
    cam.update(1);
    expect([cam.x, cam.y]).toEqual([500, 300]);
    cam.glideTo(100, 100);
    cam.dragBy(0, 0);
    cam.update(1);
    expect(cam.x).toBe(500);
  });

  it('goes there at once with reduced motion', () => {
    const cam = camera();
    cam.smooth = false;
    cam.glideTo(500, 300);
    expect([cam.x, cam.y]).toEqual([500, 300]);
  });

  it('names the three views and says when they change', () => {
    expect([0.3, 0.59, 0.6, 1.35, 1.36, 2.6].map(zoomLevel)).toEqual([
      'Strategic',
      'Strategic',
      'Regional',
      'Regional',
      'Close',
      'Close',
    ]);
    const cam = camera();
    const heard: string[] = [];
    cam.onLevelChange((level) => heard.push(level));
    for (const zoom of [1, 2, 2.2, 0.4, 0.9]) cam.zoomTo(zoom);
    expect(heard).toEqual(['Close', 'Strategic', 'Regional']);
  });
});

describe('flying from the opening into the game', () => {
  const to = { x: 700, y: 300, zoom: 1.45 };

  it('moves and zooms at once, and ends exactly there', () => {
    const cam = camera();
    cam.zoomTo(0.8);
    cam.flyTo(to);
    cam.update(0.8);
    expect(cam.x).toBeCloseTo(600);
    expect(cam.y).toBeCloseTo(350);
    expect(cam.zoom).toBeGreaterThan(0.8);
    expect(cam.zoom).toBeLessThan(1.45);
    cam.update(1);
    expect(cam.x).toBeCloseTo(to.x);
    expect(cam.y).toBeCloseTo(to.y);
    expect(cam.zoom).toBeCloseTo(to.zoom);
  });

  it('stops when the player takes over, and jumps without motion', () => {
    const cam = camera();
    cam.flyTo(to);
    cam.update(0.4);
    cam.dragBy(10, 0);
    const { x, zoom } = cam;
    cam.update(5);
    expect([cam.x, cam.zoom]).toEqual([x, zoom]);
    cam.smooth = false;
    cam.flyTo(to);
    expect([cam.x, cam.y, cam.zoom]).toEqual([to.x, to.y, to.zoom]);
  });
});
